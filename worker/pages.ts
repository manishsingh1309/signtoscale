/**
 * Accessible minimal dark-editorial HTML pages rendered by the Worker for:
 * - No-JS form POST error/retry responses (values escaped & preserved)
 * - /review/submitted (303 redirect target after durable save, or direct-visit notice)
 */

import { REVIEW_FORM, SITE_META, STUCK_OPTIONS } from '../src/content/site';
import { escapeHtml, type FieldErrors, type ReviewSubmissionInput } from '../src/lib/validation';

function renderShell(title: string, bodyContent: string): string {
  return `<!doctype html>
<html lang="${escapeHtml(SITE_META.htmlLang)}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="robots" content="noindex, nofollow">
  <meta name="color-scheme" content="dark">
  <title>${escapeHtml(title)}</title>
  <link rel="icon" href="/favicon.ico?v=3" sizes="48x48">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=3">
  <link rel="icon" type="image/png" sizes="64x64" href="/favicon.png?v=3">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3">
  <style>
    :root {
      color-scheme: dark;
      --canvas: #090C0B;
      --surface: #111714;
      --text: #FAFCFA;
      --text-secondary: #B9C5BE;
      --rule: #253027;
      --input-border: #607264;
      --green: #96FF1A;
      --green-hover: #A7FF3E;
      --on-green: #083300;
      --error: #FFA597;
    }
    *, *::before, *::after { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100svh;
      display: flex;
      flex-direction: column;
      background-color: var(--canvas);
      color: var(--text);
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      font-size: 1rem;
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
    }
    header {
      padding: 1rem max(1rem, 4vw);
      border-bottom: 1px solid var(--rule);
    }
    .brand {
      color: var(--text);
      text-decoration: none;
      font-weight: 720;
      font-size: 1.125rem;
      letter-spacing: -0.025em;
      display: inline-flex;
      align-items: center;
      min-height: 44px;
    }
    .brand-accent { color: var(--green); }
    main {
      flex: 1;
      width: 100%;
      max-width: 34rem;
      margin: 0 auto;
      padding: 3.5rem 1.25rem 4rem;
    }
    h1 {
      margin: 0 0 1rem;
      font-size: clamp(1.75rem, 4vw, 2.25rem);
      line-height: 1.1;
      letter-spacing: -0.03em;
      font-weight: 700;
      text-wrap: balance;
    }
    p { margin: 0 0 1.25rem; color: var(--text-secondary); }
    .alert {
      display: flex;
      gap: 0.625rem;
      align-items: flex-start;
      padding: 0.875rem 1rem;
      border-radius: 8px;
      border: 1px solid var(--error);
      background: #211513;
      color: var(--error);
      margin: 0 0 1.5rem;
    }
    .callout {
      padding: 1.25rem;
      border-radius: 10px;
      border: 1px solid var(--rule);
      background: var(--surface);
      margin: 1.5rem 0;
    }
    .callout p { color: var(--text); margin-bottom: 0.875rem; }
    .callout .note { color: var(--text-secondary); font-size: 0.875rem; margin: 0.625rem 0 0; }
    .field { display: flex; flex-direction: column; gap: 0.375rem; margin-bottom: 1.25rem; }
    label { font-weight: 580; font-size: 0.92rem; color: var(--text); }
    .helper { font-size: 0.85rem; color: var(--text-secondary); }
    .field-error { color: var(--error); font-size: 0.88rem; display: flex; gap: 0.375rem; align-items: center; }
    input, select {
      width: 100%;
      min-height: 50px;
      padding: 0.75rem 0.95rem;
      border-radius: 8px;
      border: 1px solid var(--input-border);
      background: var(--surface);
      color: var(--text);
      font: inherit;
      font-size: 1rem;
    }
    input[aria-invalid="true"] { border-color: var(--error); }
    input:focus-visible, select:focus-visible, a:focus-visible, button:focus-visible {
      outline: 2px solid var(--green);
      outline-offset: 2px;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 100%;
      min-height: 52px;
      padding: 0.85rem 1.25rem;
      border: 0;
      border-radius: 8px;
      background: var(--green);
      color: var(--on-green);
      font: inherit;
      font-weight: 640;
      text-decoration: none;
      cursor: pointer;
    }
    .btn:hover { background: var(--green-hover); }
    .link { color: var(--green); text-underline-offset: 0.2em; }
    .link-back {
      display: inline-flex;
      align-items: center;
      min-height: 44px;
      margin-top: 1.25rem;
      color: var(--text-secondary);
      text-underline-offset: 0.2em;
    }
    .hp {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    footer {
      border-top: 1px solid var(--rule);
      padding: 1.5rem max(1rem, 4vw);
      color: var(--text-secondary);
      font-size: 0.875rem;
      text-align: center;
    }
  </style>
</head>
<body>
  <header>
    <a class="brand" href="/" aria-label="${escapeHtml(SITE_META.brandFull)}">${escapeHtml(SITE_META.brandPrefix)}<span class="brand-accent">${escapeHtml(SITE_META.brandAccent)}</span></a>
  </header>
  <main>
    ${bodyContent}
  </main>
  <footer>
    <span>${escapeHtml(SITE_META.brandFull)} · Co-founded by ${escapeHtml(SITE_META.founderName)} · <a class="link" href="/privacy">Privacy</a> · <a class="link" href="/terms">Terms</a></span>
  </footer>
</body>
</html>`;
}

export function renderSubmittedPage(options: {
  verified: boolean;
  calendarUrl: string;
}): string {
  if (!options.verified) {
    const body = `
      <h1>${escapeHtml(REVIEW_FORM.directVisit.heading)}</h1>
      <p>${escapeHtml(REVIEW_FORM.directVisit.body)}</p>
      <a class="btn" href="/#review">${escapeHtml(REVIEW_FORM.directVisit.ctaLabel)}</a>
    `;
    return renderShell(SITE_META.submittedTitle, body);
  }

  const calendarBlock = options.calendarUrl
    ? `<div class="callout">
         <p>${escapeHtml(REVIEW_FORM.success.savedWithCalendar)}</p>
         <a class="btn" href="${escapeHtml(options.calendarUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(REVIEW_FORM.success.calendarLinkLabel)}</a>
         <p class="note">${escapeHtml(REVIEW_FORM.success.calendarNote)}</p>
       </div>`
    : '';

  const body = `
    <div role="status" aria-live="polite">
      <h1>${escapeHtml(REVIEW_FORM.success.heading)}</h1>
      <p>${escapeHtml(REVIEW_FORM.success.body)}</p>
    </div>
    ${calendarBlock}
    <a class="link-back" href="/">${escapeHtml(REVIEW_FORM.success.backHomeLabel)}</a>
  `;
  return renderShell(SITE_META.submittedTitle, body);
}

export function renderNoJsErrorPage(options: {
  bannerMessage: string;
  values: ReviewSubmissionInput;
  errors: FieldErrors;
  contactEmail: string;
}): string {
  const { bannerMessage, values, errors, contactEmail } = options;

  const fallbackEmail = contactEmail
    ? `<p>${escapeHtml(REVIEW_FORM.errors.emailFallbackPrefix)}<a class="link" href="mailto:${escapeHtml(contactEmail)}">${escapeHtml(contactEmail)}</a>.</p>`
    : '';

  const optionsHtml = STUCK_OPTIONS.map((opt) => {
    const selected = values.stuckReason === opt.value ? ' selected' : '';
    return `<option value="${escapeHtml(opt.value)}"${selected}>${escapeHtml(opt.label)}</option>`;
  }).join('');

  const body = `
    <h1>${escapeHtml(REVIEW_FORM.heading)}</h1>
    <div class="alert" role="alert">
      <span aria-hidden="true">!</span>
      <span>${escapeHtml(bannerMessage)}</span>
    </div>
    ${fallbackEmail}
    <form action="/api/review" method="POST" novalidate>
      <div class="hp" aria-hidden="true">
        <label for="website">${escapeHtml(REVIEW_FORM.honeypotLabel)}</label>
        <input id="website" name="website" type="text" tabindex="-1" autocomplete="off">
      </div>
      <div class="field">
        <label for="first_name">${escapeHtml(REVIEW_FORM.fields.firstName.label)}</label>
        <input
          id="first_name"
          name="first_name"
          type="text"
          required
          maxlength="80"
          autocomplete="given-name"
          value="${escapeHtml(values.firstName)}"
          ${errors.firstName ? 'aria-invalid="true" aria-describedby="first_name_err"' : ''}
        >
        ${errors.firstName ? `<span class="field-error" id="first_name_err"><span aria-hidden="true">!</span><span>${escapeHtml(errors.firstName)}</span></span>` : ''}
      </div>

      <div class="field">
        <label for="email">${escapeHtml(REVIEW_FORM.fields.email.label)}</label>
        <input
          id="email"
          name="email"
          type="email"
          required
          maxlength="254"
          autocomplete="email"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          value="${escapeHtml(values.email)}"
          ${errors.email ? 'aria-invalid="true" aria-describedby="email_err"' : ''}
        >
        ${errors.email ? `<span class="field-error" id="email_err"><span aria-hidden="true">!</span><span>${escapeHtml(errors.email)}</span></span>` : ''}
      </div>

      <div class="field">
        <label for="profile_or_url">${escapeHtml(REVIEW_FORM.fields.profileOrUrl.label)}</label>
        <span class="helper" id="profile_help">${escapeHtml(REVIEW_FORM.fields.profileOrUrl.helper)}</span>
        <input
          id="profile_or_url"
          name="profile_or_url"
          type="text"
          required
          maxlength="200"
          autocorrect="off"
          autocapitalize="none"
          spellcheck="false"
          value="${escapeHtml(values.profileOrUrl)}"
          aria-describedby="profile_help${errors.profileOrUrl ? ' profile_err' : ''}"
          ${errors.profileOrUrl ? 'aria-invalid="true"' : ''}
        >
        ${errors.profileOrUrl ? `<span class="field-error" id="profile_err"><span aria-hidden="true">!</span><span>${escapeHtml(errors.profileOrUrl)}</span></span>` : ''}
      </div>

      <div class="field">
        <label for="stuck_reason">${escapeHtml(REVIEW_FORM.fields.stuckReason.label)} <span class="helper">(${escapeHtml(REVIEW_FORM.fields.stuckReason.optionalMark)})</span></label>
        <select id="stuck_reason" name="stuck_reason">
          <option value="">${escapeHtml(REVIEW_FORM.fields.stuckReason.placeholder)}</option>
          ${optionsHtml}
        </select>
      </div>

      <input type="hidden" name="campaign_source" value="${escapeHtml(values.campaignSource)}">
      <button class="btn" type="submit">${escapeHtml(REVIEW_FORM.submitLabel)}</button>
    </form>
    <a class="link-back" href="/#review">${escapeHtml(REVIEW_FORM.success.backHomeLabel)}</a>
  `;

  return renderShell(SITE_META.submittedTitle, body);
}
