/**
 * Public build-time configuration derived from environment variables.
 * Never place secrets or unapproved private names here.
 */

export interface ProofReceipt {
  imageUrl: string;
  title: string;
  subtitle: string;
  alt: string;
}

export interface PublicConfig {
  siteUrl: string;
  contactEmail: string;
  calendarUrl: string;
  formEndpoint: string;
  web3FormsKey: string;
  analyticsEndpoint: string;
  caseClientName: string;
  founderPortraitUrl: string;
  founderPortraitAlt: string;
  caseScreenshotUrl: string;
  caseScreenshotAlt: string;
  caseScreenshotCaption: string;
  proofReceipts: ProofReceipt[];
  walkthroughVideoUrl: string;
  walkthroughPosterUrl: string;
  walkthroughCaptionsUrl: string;
  walkthroughTranscriptUrl: string;
  noindex: boolean;
}

function readEnv(key: string): string {
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    return process.env[key].trim();
  }
  return '';
}

function safeHttpsUrl(value: string): string {
  if (!value) return '';
  try {
    const parsed = new URL(value);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

function safeMediaPath(value: string): string {
  if (!value) return '';
  if (value.startsWith('/') && !value.startsWith('//')) {
    return value;
  }
  return safeHttpsUrl(value);
}

function safeEmail(value: string): string {
  if (!value) return '';
  if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 254) {
    return value;
  }
  return '';
}

function parseProofReceipts(raw: string): ProofReceipt[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const out: ProofReceipt[] = [];
    for (const item of parsed.slice(0, 12)) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const imageUrl = safeMediaPath(typeof obj.imageUrl === 'string' ? obj.imageUrl : '');
      const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 80) : '';
      const subtitle = typeof obj.subtitle === 'string' ? obj.subtitle.trim().slice(0, 80) : '';
      const alt = typeof obj.alt === 'string' ? obj.alt.trim().slice(0, 140) : title;
      if (imageUrl && title) {
        out.push({ imageUrl, title, subtitle, alt });
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function getPublicConfig(): PublicConfig {
  const rawSiteUrl = readEnv('PUBLIC_SITE_URL') || 'https://signtoscale.in';
  const siteUrl = safeHttpsUrl(rawSiteUrl) || 'https://signtoscale.in';

  const contactEmail = safeEmail(readEnv('PUBLIC_CONTACT_EMAIL')) || 'signtoscale@gmail.com';
  const defaultFormEndpoint = 'https://api.web3forms.com/submit';
  const web3FormsKey =
    readEnv('PUBLIC_WEB3FORMS_KEY') || 'c09ab9e7-d053-43d9-9d83-634683688952';

  return {
    siteUrl: siteUrl.replace(/\/+$/, ''),
    contactEmail,
    calendarUrl:
      safeHttpsUrl(readEnv('PUBLIC_CALENDAR_URL')) ||
      'https://calendly.com/signtoscale/1-1-consultation',
    formEndpoint: safeHttpsUrl(readEnv('PUBLIC_FORM_ENDPOINT')) || defaultFormEndpoint,
    web3FormsKey,
    analyticsEndpoint: safeMediaPath(readEnv('PUBLIC_ANALYTICS_ENDPOINT')),
    // Only populated at build time when written naming permission is granted.
    caseClientName: readEnv('CASE_CLIENT_NAME'),
    founderPortraitUrl: safeMediaPath(readEnv('PUBLIC_FOUNDER_PORTRAIT_URL')),
    founderPortraitAlt: readEnv('PUBLIC_FOUNDER_PORTRAIT_ALT'),
    caseScreenshotUrl: safeMediaPath(readEnv('PUBLIC_CASE_SCREENSHOT_URL')),
    caseScreenshotAlt: readEnv('PUBLIC_CASE_SCREENSHOT_ALT'),
    caseScreenshotCaption: readEnv('PUBLIC_CASE_SCREENSHOT_CAPTION'),
    proofReceipts: parseProofReceipts(readEnv('PUBLIC_PROOF_RECEIPTS')),
    walkthroughVideoUrl: safeMediaPath(readEnv('PUBLIC_WALKTHROUGH_VIDEO_URL')),
    walkthroughPosterUrl: safeMediaPath(readEnv('PUBLIC_WALKTHROUGH_POSTER_URL')),
    walkthroughCaptionsUrl: safeMediaPath(readEnv('PUBLIC_WALKTHROUGH_CAPTIONS_URL')),
    walkthroughTranscriptUrl: safeMediaPath(readEnv('PUBLIC_WALKTHROUGH_TRANSCRIPT_URL')),
    noindex: readEnv('PUBLIC_NOINDEX') === 'true',
  };
}

/**
 * Walkthrough is rendered ONLY when all four approved media pieces are configured.
 */
export function hasCompleteWalkthrough(config: PublicConfig): boolean {
  return Boolean(
    config.walkthroughVideoUrl &&
      config.walkthroughPosterUrl &&
      config.walkthroughCaptionsUrl &&
      config.walkthroughTranscriptUrl,
  );
}
