/**
 * Shared validation and sanitisation module used by both the browser and the
 * Cloudflare Worker. Zero external dependencies so bundle size stays tiny.
 */

import { REVIEW_FORM, STUCK_OPTIONS, type StuckReasonValue } from '../content/site';

export const LIMITS = {
  firstNameMin: 1,
  firstNameMax: 80,
  emailMax: 254,
  profileOrUrlMax: 200,
  campaignSourceMax: 48,
  submissionKeyMax: 100,
  bodyMaxBytes: 10 * 1024, // 10 KB
} as const;

export const ALLOWED_STUCK_VALUES = new Set<string>(
  STUCK_OPTIONS.map((option) => option.value),
);

export const ALLOWED_CAMPAIGN_SOURCES = new Set<string>([
  'ig_dm',
  'ig_bio',
  'referral',
  'email',
  'direct',
  'linkedin',
  'youtube',
  'x',
]);

export interface ReviewSubmissionInput {
  firstName: string;
  email: string;
  profileOrUrl: string;
  stuckReason: StuckReasonValue;
  campaignSource: string;
  submissionKey: string;
  website: string; // honeypot
}

export type FieldErrorKey = 'firstName' | 'email' | 'profileOrUrl';

export type FieldErrors = Partial<Record<FieldErrorKey, string>>;

export interface ValidationResult {
  ok: boolean;
  values: ReviewSubmissionInput;
  errors: FieldErrors;
  honeypotTriggered: boolean;
}

/**
 * Strip ASCII control characters and collapse internal whitespace cleanly.
 */
export function cleanSingleLine(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function validateFirstName(raw: string): string | null {
  const value = cleanSingleLine(raw);
  if (value.length < LIMITS.firstNameMin || value.length > LIMITS.firstNameMax) {
    return REVIEW_FORM.errors.firstName;
  }
  if (!/\p{L}/u.test(value)) {
    return REVIEW_FORM.errors.firstName;
  }
  if (/[<>]/.test(value)) {
    return REVIEW_FORM.errors.firstName;
  }
  return null;
}

export function normalizeEmail(raw: string): string {
  return cleanSingleLine(raw).toLowerCase();
}

export function validateEmail(raw: string): string | null {
  const value = normalizeEmail(raw);
  if (!value || value.length > LIMITS.emailMax) {
    return REVIEW_FORM.errors.email;
  }
  if (/\s/.test(value)) {
    return REVIEW_FORM.errors.email;
  }
  const parts = value.split('@');
  if (parts.length !== 2) {
    return REVIEW_FORM.errors.email;
  }
  const [local, domain] = parts;
  if (!local || !domain) {
    return REVIEW_FORM.errors.email;
  }
  if (
    local.length > 64 ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..')
  ) {
    return REVIEW_FORM.errors.email;
  }
  if (
    domain.length > 253 ||
    !domain.includes('.') ||
    domain.startsWith('.') ||
    domain.endsWith('.') ||
    domain.includes('..')
  ) {
    return REVIEW_FORM.errors.email;
  }
  const labels = domain.split('.');
  const tld = labels[labels.length - 1] ?? '';
  if (tld.length < 2 || !/^[a-z]{2,63}$/.test(tld)) {
    return REVIEW_FORM.errors.email;
  }
  for (const label of labels) {
    if (
      !label ||
      label.length > 63 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    ) {
      return REVIEW_FORM.errors.email;
    }
  }
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) {
    return REVIEW_FORM.errors.email;
  }
  return null;
}

function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!host) return true;
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '::'
  ) {
    return true;
  }
  const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
  }
  if (host.includes(':')) {
    if (
      host.startsWith('fc') ||
      host.startsWith('fd') ||
      host.startsWith('fe80') ||
      host.startsWith('::ffff:')
    ) {
      return true;
    }
  }
  return false;
}

export interface NormalizedProfileResult {
  valid: boolean;
  normalized: string;
}

/**
 * Validates either:
 * - An Instagram-style handle (`@yourname`, 1-30 chars of letters, digits, `_`, `.`)
 * - A public http(s) URL or bare public domain (never fetched server-side)
 * Rejects unsafe schemes (javascript:, data:, file:, ftp:, etc.), embedded credentials,
 * control characters, and local/private addresses.
 */
export function normalizeProfileOrUrl(raw: string): NormalizedProfileResult {
  const value = cleanSingleLine(raw);
  if (!value || value.length > LIMITS.profileOrUrlMax) {
    return { valid: false, normalized: value };
  }
  if (/\s/.test(value) || /[<>]/.test(value)) {
    return { valid: false, normalized: value };
  }

  if (value.startsWith('@')) {
    const handle = value.slice(1);
    if (
      handle.length >= 1 &&
      handle.length <= 30 &&
      /^[A-Za-z0-9](?:[A-Za-z0-9._]*[A-Za-z0-9_])?$/.test(handle) &&
      !handle.includes('..')
    ) {
      return { valid: true, normalized: `@${handle}` };
    }
    return { valid: false, normalized: value };
  }

  const schemeMatch = value.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (schemeMatch) {
    const scheme = (schemeMatch[1] ?? '').toLowerCase();
    if (scheme !== 'http' && scheme !== 'https') {
      return { valid: false, normalized: value };
    }
    if (!/^https?:\/\//i.test(value)) {
      return { valid: false, normalized: value };
    }
  }

  if (value.startsWith('//')) {
    return { valid: false, normalized: value };
  }

  const candidate = schemeMatch ? value : `https://${value}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return { valid: false, normalized: value };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valid: false, normalized: value };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, normalized: value };
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return { valid: false, normalized: value };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (isLocalOrPrivateHost(hostname)) {
    return { valid: false, normalized: value };
  }
  if (!hostname.includes('.')) {
    return { valid: false, normalized: value };
  }
  const labels = hostname.split('.');
  const tld = labels[labels.length - 1] ?? '';
  if (!/^[a-z]{2,63}$/.test(tld)) {
    return { valid: false, normalized: value };
  }
  for (const label of labels) {
    if (
      !label ||
      label.length > 63 ||
      !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(label)
    ) {
      return { valid: false, normalized: value };
    }
  }

  const normalized = schemeMatch ? parsed.toString() : value;
  if (normalized.length > LIMITS.profileOrUrlMax) {
    return { valid: false, normalized: value };
  }
  return { valid: true, normalized };
}

export function validateProfileOrUrl(raw: string): string | null {
  return normalizeProfileOrUrl(raw).valid ? null : REVIEW_FORM.errors.profileOrUrl;
}

export function sanitizeStuckReason(raw: unknown): StuckReasonValue {
  const value = cleanSingleLine(raw);
  if (value && ALLOWED_STUCK_VALUES.has(value)) {
    return value as StuckReasonValue;
  }
  return '';
}

export function sanitizeCampaignSource(raw: unknown): string {
  const value = cleanSingleLine(raw).toLowerCase();
  if (
    value &&
    value.length <= LIMITS.campaignSourceMax &&
    ALLOWED_CAMPAIGN_SOURCES.has(value)
  ) {
    return value;
  }
  return '';
}

export function sanitizeSubmissionKey(raw: unknown): string {
  const value = cleanSingleLine(raw);
  if (
    value.length >= 16 &&
    value.length <= LIMITS.submissionKeyMax &&
    /^[A-Za-z0-9_-]+$/.test(value)
  ) {
    return value;
  }
  return '';
}

export function validateReviewInput(raw: Record<string, unknown>): ValidationResult {
  const firstName = cleanSingleLine(raw.first_name ?? raw.firstName ?? '');
  const email = normalizeEmail(cleanSingleLine(raw.email ?? ''));
  const rawProfile = cleanSingleLine(raw.profile_or_url ?? raw.profileOrUrl ?? '');
  const profileResult = normalizeProfileOrUrl(rawProfile);
  const stuckReason = sanitizeStuckReason(raw.stuck_reason ?? raw.stuckReason ?? '');
  const campaignSource = sanitizeCampaignSource(
    raw.campaign_source ?? raw.campaignSource ?? '',
  );
  const submissionKey = sanitizeSubmissionKey(
    raw.submission_key ?? raw.submissionKey ?? '',
  );
  const website = cleanSingleLine(raw.website ?? '');

  const errors: FieldErrors = {};

  const firstNameErr = validateFirstName(firstName);
  if (firstNameErr) errors.firstName = firstNameErr;

  const emailErr = validateEmail(email);
  if (emailErr) errors.email = emailErr;

  if (!profileResult.valid) {
    errors.profileOrUrl = REVIEW_FORM.errors.profileOrUrl;
  }

  return {
    ok: Object.keys(errors).length === 0,
    values: {
      firstName,
      email,
      profileOrUrl: profileResult.valid ? profileResult.normalized : rawProfile,
      stuckReason,
      campaignSource,
      submissionKey,
      website,
    },
    errors,
    honeypotTriggered: website.length > 0,
  };
}

export function escapeHtml(input: string): string {
  return String(input)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeForEmail(input: string): string {
  return String(input)
    .replace(/[\r\n\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
