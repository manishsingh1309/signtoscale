/**
 * SignToScale Cloudflare Worker entry point.
 *
 * Handles:
 * - POST /api/review       (enhanced JSON & plain HTML form submission)
 * - GET  /review/submitted (verified redirect confirmation page; direct visits never claim success)
 * - Everything else        (static assets from ./dist via env.ASSETS)
 *
 * Security invariants:
 * - No public list, export, or debug endpoints.
 * - Never logs names, emails, submitted links, raw IPs, or secrets.
 * - Writes lead + pending notification atomically inside one D1 batch.
 * - Email alert failure never fails or repeats the visitor's request.
 */

import { REVIEW_FORM } from '../src/content/site';
import {
  LIMITS,
  validateReviewInput,
  type FieldErrors,
  type ReviewSubmissionInput,
} from '../src/lib/validation';
import { sendOwnerAlert } from './email';
import { renderNoJsErrorPage, renderSubmittedPage } from './pages';
import {
  SECURITY_HEADERS_HTML,
  SECURITY_HEADERS_JSON,
  checkSameOrigin,
  createSubmittedCookie,
  getClientIpHashKey,
  getPositiveIntEnv,
  hmacSha256Hex,
  safeEmailOrEmpty,
  safeHttpsUrlOrEmpty,
  sha256Hex,
  verifySubmittedCookie,
  type Env,
} from './security';

const DEDUPE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function isJsonRequest(request: Request): boolean {
  const accept = request.headers.get('Accept') ?? '';
  const requestedWith = request.headers.get('X-Requested-With') ?? '';
  const contentType = request.headers.get('Content-Type') ?? '';
  return (
    requestedWith.toLowerCase() === 'fetch' ||
    accept.includes('application/json') ||
    contentType.includes('application/json')
  );
}

function jsonResponse(
  status: number,
  body: Record<string, unknown>,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...SECURITY_HEADERS_JSON,
      ...extraHeaders,
    },
  });
}

function htmlResponse(
  status: number,
  html: string,
  extraHeaders?: Record<string, string>,
): Response {
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      ...SECURITY_HEADERS_HTML,
      ...extraHeaders,
    },
  });
}

async function readBodyWithLimit(
  request: Request,
  maxBytes: number,
): Promise<{ tooLarge: boolean; bytes: Uint8Array }> {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declared = Number.parseInt(contentLengthHeader, 10);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { tooLarge: true, bytes: new Uint8Array(0) };
    }
  }

  if (!request.body) {
    return { tooLarge: false, bytes: new Uint8Array(0) };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return { tooLarge: true, bytes: new Uint8Array(0) };
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { tooLarge: false, bytes: merged };
}

function parseContentType(header: string | null): string {
  if (!header) return '';
  return (header.split(';')[0] ?? '').trim().toLowerCase();
}

async function parseSubmissionPayload(
  request: Request,
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; code: string }
> {
  const contentType = parseContentType(request.headers.get('Content-Type'));
  if (
    contentType !== 'application/json' &&
    contentType !== 'application/x-www-form-urlencoded' &&
    contentType !== 'multipart/form-data'
  ) {
    return { ok: false, status: 415, code: 'unsupported_media_type' };
  }

  const { tooLarge, bytes } = await readBodyWithLimit(request, LIMITS.bodyMaxBytes);
  if (tooLarge) {
    return { ok: false, status: 413, code: 'payload_too_large' };
  }

  try {
    if (contentType === 'application/json') {
      const text = new TextDecoder().decode(bytes);
      const parsed: unknown = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { ok: false, status: 400, code: 'invalid_json' };
      }
      return { ok: true, data: parsed as Record<string, unknown> };
    }

    if (contentType === 'application/x-www-form-urlencoded') {
      const text = new TextDecoder().decode(bytes);
      const params = new URLSearchParams(text);
      const obj: Record<string, unknown> = {};
      params.forEach((value, key) => {
        if (!(key in obj)) {
          obj[key] = value;
        }
      });
      return { ok: true, data: obj };
    }

    // multipart/form-data — rebuild a bounded Request with the exact bytes already verified <= 10 KB.
    const bodyCopy = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(bodyCopy).set(bytes);
    const boundedReq = new Request(request.url, {
      method: 'POST',
      headers: { 'Content-Type': request.headers.get('Content-Type') ?? '' },
      body: bodyCopy,
    });
    const formData = await boundedReq.formData();
    const obj: Record<string, unknown> = {};
    formData.forEach((value, key) => {
      if (typeof value === 'string' && !(key in obj)) {
        obj[key] = value;
      }
    });
    return { ok: true, data: obj };
  } catch {
    return { ok: false, status: 400, code: 'malformed_body' };
  }
}

interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

async function enforceRateLimit(
  request: Request,
  env: Env,
): Promise<RateLimitResult> {
  const maxAttempts = getPositiveIntEnv(env.RATE_LIMIT_MAX_ATTEMPTS, 5, 1, 100);
  const windowSeconds = getPositiveIntEnv(env.RATE_LIMIT_WINDOW_SECONDS, 600, 60, 86400);
  const nowSec = Math.floor(Date.now() / 1000);

  const hashSecret = getClientIpHashKey(env);
  if (!hashSecret) {
    // Missing secret in production fails closed rather than storing raw IPs or disabling rate limiting.
    throw new Error('rate_limit_secret_missing');
  }

  const rawIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'unknown';
  const keyHash = await hmacSha256Hex(hashSecret, `rl:${rawIp}`);

  // Opportunistic expired counter cleanup.
  await env.DB.prepare('DELETE FROM rate_limits WHERE expires_at <= ?1')
    .bind(nowSec)
    .run();

  const windowStart = nowSec;
  const expiresAt = nowSec + windowSeconds;

  await env.DB.prepare(
    `INSERT INTO rate_limits (key_hash, attempts, window_start, expires_at)
     VALUES (?1, 1, ?2, ?3)
     ON CONFLICT(key_hash) DO UPDATE SET
       attempts = CASE WHEN expires_at <= ?2 THEN 1 ELSE attempts + 1 END,
       window_start = CASE WHEN expires_at <= ?2 THEN ?2 ELSE window_start END,
       expires_at = CASE WHEN expires_at <= ?2 THEN ?3 ELSE expires_at END`,
  )
    .bind(keyHash, windowStart, expiresAt)
    .run();

  const row = await env.DB.prepare(
    'SELECT attempts, expires_at FROM rate_limits WHERE key_hash = ?1',
  )
    .bind(keyHash)
    .first<{ attempts: number; expires_at: number }>();

  if (!row) {
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (row.attempts > maxAttempts) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, row.expires_at - nowSec),
    };
  }

  return { allowed: true, retryAfterSeconds: 0 };
}

function emptyValues(): ReviewSubmissionInput {
  return {
    firstName: '',
    email: '',
    profileOrUrl: '',
    stuckReason: '',
    campaignSource: '',
    submissionKey: '',
    website: '',
  };
}

function respondError(options: {
  wantsJson: boolean;
  status: number;
  code: string;
  message: string;
  values: ReviewSubmissionInput;
  fieldErrors?: FieldErrors;
  contactEmail: string;
  retryAfterSeconds?: number;
}): Response {
  const extraHeaders: Record<string, string> = {};
  if (options.retryAfterSeconds && options.retryAfterSeconds > 0) {
    extraHeaders['Retry-After'] = String(options.retryAfterSeconds);
  }

  if (options.wantsJson) {
    return jsonResponse(
      options.status,
      {
        ok: false,
        code: options.code,
        message: options.message,
        ...(options.fieldErrors ? { errors: options.fieldErrors } : {}),
      },
      extraHeaders,
    );
  }

  return htmlResponse(
    options.status,
    renderNoJsErrorPage({
      bannerMessage: options.message,
      values: options.values,
      errors: options.fieldErrors ?? {},
      contactEmail: options.contactEmail,
    }),
    extraHeaders,
  );
}

async function respondSuccess(options: {
  request: Request;
  env: Env;
  wantsJson: boolean;
  duplicate: boolean;
  calendarUrl: string;
}): Promise<Response> {
  if (options.wantsJson) {
    return jsonResponse(options.duplicate ? 200 : 201, {
      ok: true,
      duplicate: options.duplicate,
      message: REVIEW_FORM.success.heading,
      detail: REVIEW_FORM.success.body,
      ...(options.calendarUrl ? { calendarUrl: options.calendarUrl } : {}),
    });
  }

  const cookie = await createSubmittedCookie(options.request, options.env);
  const headers: Record<string, string> = {
    Location: '/review/submitted',
    ...SECURITY_HEADERS_JSON,
  };
  delete headers['Content-Type'];
  if (cookie) {
    headers['Set-Cookie'] = cookie;
  }
  return new Response(null, { status: 303, headers });
}

async function handleReviewPost(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
): Promise<Response> {
  const wantsJson = isJsonRequest(request);
  const calendarUrl = safeHttpsUrlOrEmpty(env.PUBLIC_CALENDAR_URL);
  const contactEmail = safeEmailOrEmpty(env.PUBLIC_CONTACT_EMAIL);

  if (!checkSameOrigin(request, env)) {
    return respondError({
      wantsJson,
      status: 403,
      code: 'forbidden_origin',
      message: REVIEW_FORM.errors.saveFailure,
      values: emptyValues(),
      contactEmail,
    });
  }

  const parsed = await parseSubmissionPayload(request);
  if (!parsed.ok) {
    return respondError({
      wantsJson,
      status: parsed.status,
      code: parsed.code,
      message: REVIEW_FORM.errors.saveFailure,
      values: emptyValues(),
      contactEmail,
    });
  }

  const validation = validateReviewInput(parsed.data);

  // Silent bot trap — never stores, never emails, never claims a genuine analytics save.
  if (validation.honeypotTriggered) {
    return respondSuccess({
      request,
      env,
      wantsJson,
      duplicate: true,
      calendarUrl: '',
    });
  }

  // Enforce persistent rate limit before checking DB duplicates or accepting leads.
  try {
    const rate = await enforceRateLimit(request, env);
    if (!rate.allowed) {
      return respondError({
        wantsJson,
        status: 429,
        code: 'rate_limited',
        message: REVIEW_FORM.errors.rateLimit,
        values: validation.values,
        contactEmail,
        retryAfterSeconds: rate.retryAfterSeconds,
      });
    }
  } catch {
    return respondError({
      wantsJson,
      status: 503,
      code: 'storage_unavailable',
      message: REVIEW_FORM.errors.saveFailure,
      values: validation.values,
      contactEmail,
    });
  }

  if (!validation.ok) {
    const firstMessage =
      validation.errors.firstName ||
      validation.errors.email ||
      validation.errors.profileOrUrl ||
      REVIEW_FORM.errors.saveFailure;
    return respondError({
      wantsJson,
      status: 422,
      code: 'validation_error',
      message: firstMessage,
      values: validation.values,
      fieldErrors: validation.errors,
      contactEmail,
    });
  }

  const { firstName, email, profileOrUrl, stuckReason, campaignSource } = validation.values;
  const submissionKey =
    validation.values.submissionKey || `srv_${crypto.randomUUID().replace(/-/g, '')}`;
  const hasClientKey = Boolean(validation.values.submissionKey);

  const now = new Date();
  const createdAt = now.toISOString();
  const dedupeCutoff = new Date(now.getTime() - DEDUPE_WINDOW_MS).toISOString();
  const contentFingerprint = await sha256Hex(
    `${firstName.toLowerCase()}|${email}|${profileOrUrl.toLowerCase()}|${stuckReason}`,
  );

  try {
    // 1. Check idempotency key match (handles client retries after dropped response).
    if (hasClientKey) {
      const existingByKey = await env.DB.prepare(
        'SELECT id FROM leads WHERE submission_key = ?1 LIMIT 1',
      )
        .bind(submissionKey)
        .first<{ id: string }>();
      if (existingByKey) {
        return respondSuccess({
          request,
          env,
          wantsJson,
          duplicate: true,
          calendarUrl,
        });
      }
    }

    // 2. Suppress rapid identical retries (primarily protects no-JS double submits within 10 min).
    const recentDuplicate = await env.DB.prepare(
      'SELECT id FROM leads WHERE content_fingerprint = ?1 AND created_at >= ?2 LIMIT 1',
    )
      .bind(contentFingerprint, dedupeCutoff)
      .first<{ id: string }>();
    if (recentDuplicate) {
      return respondSuccess({
        request,
        env,
        wantsJson,
        duplicate: true,
        calendarUrl,
      });
    }

    const leadId = `lead_${crypto.randomUUID().replace(/-/g, '')}`;
    const notificationId = `ntf_${crypto.randomUUID().replace(/-/g, '')}`;
    const idempotencyKey = `review-alert/${leadId}`;
    const initialNotificationState = env.EMAIL_ENABLED === 'true' ? 'pending' : 'disabled';

    // 3. Atomic transaction: store lead and notification intent together.
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO leads (
           id, submission_key, content_fingerprint, created_at,
           first_name, email, profile_or_url, stuck_reason,
           campaign_source, status, notification_state, notification_attempts
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 'new', ?10, 0)`,
      ).bind(
        leadId,
        submissionKey,
        contentFingerprint,
        createdAt,
        firstName,
        email,
        profileOrUrl,
        stuckReason,
        campaignSource,
        initialNotificationState,
      ),
      env.DB.prepare(
        `INSERT INTO notifications (
           id, lead_id, channel, idempotency_key, state, attempts, created_at, updated_at
         ) VALUES (?1, ?2, 'email', ?3, ?4, 0, ?5, ?5)`,
      ).bind(notificationId, leadId, idempotencyKey, initialNotificationState, createdAt),
    ]);

    // 4. Optional owner alert (never fails or repeats the visitor's request).
    if (env.EMAIL_ENABLED === 'true') {
      const dispatch = (async () => {
        const result = await sendOwnerAlert(env, {
          notificationId,
          leadId,
          createdAt,
          firstName,
          email,
          profileOrUrl,
          stuckReason,
          campaignSource,
          idempotencyKey,
        });
        const updatedAt = new Date().toISOString();
        const nextState = result.sent ? 'sent' : 'failed';
        try {
          await env.DB.batch([
            env.DB.prepare(
              `UPDATE notifications
               SET state = ?1, attempts = attempts + 1, provider_message_id = ?2,
                   last_error = ?3, updated_at = ?4, sent_at = ?5
               WHERE id = ?6`,
            ).bind(
              nextState,
              result.providerMessageId,
              result.error,
              updatedAt,
              result.sent ? updatedAt : null,
              notificationId,
            ),
            env.DB.prepare(
              `UPDATE leads
               SET notification_state = ?1, notification_attempts = notification_attempts + 1
               WHERE id = ?2`,
            ).bind(nextState, leadId),
          ]);
        } catch {
          // Lead is already durably stored; notification failure can be inspected via CLI.
        }
      })();

      // Wait briefly inside waitUntil so production stays fast while local tests can observe sink state reliably.
      ctx.waitUntil(dispatch);
    }

    return respondSuccess({
      request,
      env,
      wantsJson,
      duplicate: false,
      calendarUrl,
    });
  } catch (err) {
    // Handle unique constraint race condition gracefully as a deduplicated success.
    const message = err instanceof Error ? err.message : '';
    if (message.includes('UNIQUE constraint failed') && message.includes('submission_key')) {
      return respondSuccess({
        request,
        env,
        wantsJson,
        duplicate: true,
        calendarUrl,
      });
    }

    return respondError({
      wantsJson,
      status: 503,
      code: 'storage_unavailable',
      message: REVIEW_FORM.errors.saveFailure,
      values: validation.values,
      contactEmail,
    });
  }
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    if (pathname === '/api/review' || pathname === '/api/review/') {
      if (request.method === 'POST') {
        return handleReviewPost(request, env, ctx);
      }
      return jsonResponse(
        405,
        { ok: false, code: 'method_not_allowed', message: 'Method not allowed.' },
        { Allow: 'POST' },
      );
    }

    if (pathname === '/review/submitted' || pathname === '/review/submitted/') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return new Response('Method Not Allowed', {
          status: 405,
          headers: { Allow: 'GET, HEAD', ...SECURITY_HEADERS_HTML },
        });
      }
      const verified = await verifySubmittedCookie(request, env);
      const calendarUrl = verified ? safeHttpsUrlOrEmpty(env.PUBLIC_CALENDAR_URL) : '';
      return htmlResponse(200, renderSubmittedPage({ verified, calendarUrl }));
    }

    // Any other /api/* path returns a clean 404 (no public list/export/debug routes).
    if (pathname.startsWith('/api/')) {
      return jsonResponse(404, { ok: false, code: 'not_found', message: 'Not found.' });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
