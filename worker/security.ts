export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  SITE_ORIGIN: string;
  ALLOW_LOCAL_ORIGIN?: string;
  EMAIL_ENABLED?: string;
  EMAIL_PROVIDER?: string;
  EMAIL_FROM?: string;
  EMAIL_TO?: string;
  DEV_MAIL_SINK_URL?: string;
  RESEND_API_KEY?: string;
  IP_HASH_SECRET?: string;
  SESSION_COOKIE_SECRET?: string;
  RATE_LIMIT_MAX_ATTEMPTS?: string;
  RATE_LIMIT_WINDOW_SECONDS?: string;
  RETENTION_DAYS?: string;
  PUBLIC_CALENDAR_URL?: string;
  PUBLIC_CONTACT_EMAIL?: string;
}

export const SECURITY_HEADERS_HTML: Record<string, string> = {
  'Content-Security-Policy': [
    "default-src 'none'",
    "base-uri 'none'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "style-src 'self' 'unsafe-inline'",
    "font-src 'self'",
    "img-src 'self' data:",
    "script-src 'self'",
    "connect-src 'self'",
  ].join('; '),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'X-Robots-Tag': 'noindex, nofollow',
  'Cache-Control': 'no-store',
};

export const SECURITY_HEADERS_JSON: Record<string, string> = {
  'Content-Type': 'application/json; charset=utf-8',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store',
};

const encoder = new TextEncoder();

export async function sha256Hex(input: string): Promise<string> {
  const data = encoder.encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return bytesToHex(new Uint8Array(sig));
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (const byte of bytes) {
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
}

export function isLoopbackOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      (parsed.hostname === '127.0.0.1' ||
        parsed.hostname === 'localhost' ||
        parsed.hostname === '[::1]')
    );
  } catch {
    return false;
  }
}

export function getAllowedOrigins(env: Env, requestUrl: URL): Set<string> {
  const allowed = new Set<string>();
  const configured = env.SITE_ORIGIN?.trim();
  if (configured) {
    try {
      allowed.add(new URL(configured).origin);
    } catch {
      // Ignore invalid origin
    }
  }
  if (env.ALLOW_LOCAL_ORIGIN === 'true' && isLoopbackOrigin(requestUrl.origin)) {
    allowed.add(requestUrl.origin);
  }
  return allowed;
}

export function checkSameOrigin(request: Request, env: Env): boolean {
  const requestUrl = new URL(request.url);
  const allowed = getAllowedOrigins(env, requestUrl);

  const originHeader = request.headers.get('Origin');
  if (originHeader) {
    if (originHeader === 'null') return false;
    try {
      const parsedOrigin = new URL(originHeader).origin;
      return allowed.has(parsedOrigin);
    } catch {
      return false;
    }
  }

  // Fallback for non-fetch browsers that omit Origin on same-origin form POSTs.
  const refererHeader = request.headers.get('Referer');
  if (refererHeader) {
    try {
      const parsedReferer = new URL(refererHeader).origin;
      return allowed.has(parsedReferer);
    } catch {
      return false;
    }
  }

  // Reject POST requests with neither Origin nor Referer unless explicitly local test client
  // sending Sec-Fetch-Site: same-origin.
  const secFetchSite = request.headers.get('Sec-Fetch-Site');
  if (secFetchSite === 'same-origin') {
    return true;
  }
  return false;
}

export function getClientIpHashKey(env: Env): string {
  const secret = env.IP_HASH_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  // Safe non-empty local fallback only when explicitly running in local mode.
  if (env.ALLOW_LOCAL_ORIGIN === 'true') {
    return 'local-dev-ip-hash-key-change-in-production';
  }
  return '';
}

export function getCookieSecret(env: Env): string {
  const secret = env.SESSION_COOKIE_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (env.ALLOW_LOCAL_ORIGIN === 'true') {
    return 'local-dev-cookie-secret-change-in-production';
  }
  return '';
}

export async function createSubmittedCookie(
  request: Request,
  env: Env,
): Promise<string | null> {
  const secret = getCookieSecret(env);
  if (!secret) return null;
  const isHttps = new URL(request.url).protocol === 'https:';
  const name = isHttps ? '__Host-sts_submitted' : 'sts_submitted';
  const issuedAt = Math.floor(Date.now() / 1000);
  const nonce = crypto.randomUUID().replace(/-/g, '');
  const payload = `${issuedAt}.${nonce}`;
  const sig = await hmacSha256Hex(secret, `submitted:${payload}`);
  const attrs = [
    `${name}=${payload}.${sig}`,
    'Path=/',
    'Max-Age=600',
    'HttpOnly',
    'SameSite=Lax',
  ];
  if (isHttps) {
    attrs.push('Secure');
  }
  return attrs.join('; ');
}

export async function verifySubmittedCookie(
  request: Request,
  env: Env,
): Promise<boolean> {
  const secret = getCookieSecret(env);
  if (!secret) return false;
  const cookieHeader = request.headers.get('Cookie') ?? '';
  if (!cookieHeader) return false;

  const isHttps = new URL(request.url).protocol === 'https:';
  const name = isHttps ? '__Host-sts_submitted' : 'sts_submitted';
  const cookies = cookieHeader.split(';');
  let value = '';
  for (const rawCookie of cookies) {
    const idx = rawCookie.indexOf('=');
    if (idx === -1) continue;
    const k = rawCookie.slice(0, idx).trim();
    if (k === name) {
      value = rawCookie.slice(idx + 1).trim();
      break;
    }
  }
  if (!value) return false;

  const parts = value.split('.');
  if (parts.length !== 3) return false;
  const [issuedAtStr, nonce, sig] = parts;
  if (!issuedAtStr || !nonce || !sig) return false;
  const issuedAt = Number(issuedAtStr);
  if (!Number.isInteger(issuedAt)) return false;

  const now = Math.floor(Date.now() / 1000);
  if (issuedAt > now + 30 || now - issuedAt > 600) return false;
  if (!/^[a-f0-9]{32}$/.test(nonce)) return false;

  const expected = await hmacSha256Hex(secret, `submitted:${issuedAtStr}.${nonce}`);
  return timingSafeEqual(sig, expected);
}

export function safeHttpsUrlOrEmpty(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function safeEmailOrEmpty(value: string | undefined): string {
  const trimmed = value?.trim() ?? '';
  if (!trimmed) return '';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed) && trimmed.length <= 254) {
    return trimmed;
  }
  return '';
}

export function getPositiveIntEnv(
  raw: string | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  const parsed = Number.parseInt(raw ?? '', 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) return fallback;
  return parsed;
}
