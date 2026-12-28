# SignToScale

Client sign-up systems website and lead-capture backend for online coaches.

## Architecture

- **Frontend:** Static Astro (`output: "static"`), strict TypeScript, CSS custom properties, self-hosted `Geist Variable` font (`@fontsource-variable/geist`), minimal vanilla browser JS (zero SPA runtime, zero third-party scripts or cookies by default).
- **Backend & Hosting:** Single **Cloudflare Worker with Static Assets** (`wrangler.jsonc`). Workers with Static Assets is used instead of Pages because it is Cloudflare's current unified deployment model: static files serve directly from the edge, while `/api/*` and `/review/submitted` run Worker code first (`run_worker_first`).
- **Database:** **Cloudflare D1** (SQLite) storing review requests (`leads`), notification delivery state (`notifications`), and expiring HMAC-SHA256 rate-limit counters (`rate_limits`). Raw IP addresses and raw referrers are never stored.
- **Email alerts (optional):** Off by default (`EMAIL_ENABLED="false"`). Includes a Resend REST adapter using `Idempotency-Key` headers and a loopback-only local mail sink for development testing. A failed alert never fails or repeats the visitor's saved request.

## Requirements

- Node.js `>= 22.12.0` (tested on `v22.18.0`; note `sitemap@10`/`undici@8` emit benign `EBADENGINE` warnings below `22.22.1` but work cleanly)
- npm `>= 10`
- Cloudflare account + Wrangler authentication (only needed for remote D1 & deploy)

## Local Setup

```bash
# 1. Install dependencies
npm install

# 2. Copy local Worker environment variables (never commit .dev.vars)
cp .dev.vars.example .dev.vars
# Edit .dev.vars and replace the secret placeholders with random 32+ char strings.

# 3. Generate brand assets (favicon.svg, apple-touch-icon.png, og-image.png)
npm run assets

# 4. Apply D1 migrations to the local database
npm run db:migrate:local

# 5. Build the static site and run the local Worker + D1 runtime
npm run dev
```

Open `http://127.0.0.1:8787`.

To test email alerts locally without sending real email, start the loopback mail sink in a second terminal and set `EMAIL_ENABLED=true` in `.dev.vars`:

```bash
npm run dev:mail-sink
```

Captured messages are written to `.local/mail-sink/messages.jsonl` and viewable at `http://127.0.0.1:8799/messages`.

## Scripts & Verification

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Runs `astro check` and `tsc --noEmit -p tsconfig.worker.json` |
| `npm run lint` | Runs ESLint across `src/`, `worker/`, `scripts/`, and `tests/` |
| `npm run test:unit` | Runs Vitest unit tests for shared validation and sanitisation |
| `npm run build:all` | Generates assets, builds `dist/`, and runs `scripts/verify-build.mjs` |
| `npm run test:integration` | Spins up local Wrangler + D1 + mail sink and runs 13 backend lifecycle tests |
| `npm run test:e2e` | Spins up local Wrangler + D1 and runs Playwright responsive, a11y, no-JS, and screenshot checks |
| `npm run check:launch` | Fails until required production details (D1 ID, domain, contact, legal review, offer sign-off) are set |

## Owner Guide

### Editing copy, offer wording, and spelling locale
All public copy, offer wording, CTAs, form labels, error messages, confirmation text, and FAQs live in a single file:

- [`src/content/site.ts`](src/content/site.ts)

Default spelling is British (`en-GB`: `enquiries`, `programme`). To build a US-spelling campaign, set `PUBLIC_SPELLING_LOCALE=en-US` at build time and both words switch everywhere consistently.

### Enabling approved optional assets and links
All optional integrations and media are off by default so the page renders cleanly with zero gaps:

- **Case study client name:** `CASE_CLIENT_NAME` is empty by default so the site displays `US-based fitness coach`. Set it at build time **only** after written naming permission is confirmed.
- **Founder portrait:** Set `PUBLIC_FOUNDER_PORTRAIT_URL` and `PUBLIC_FOUNDER_PORTRAIT_ALT`.
- **Case study screenshot:** Set `PUBLIC_CASE_SCREENSHOT_URL`, `PUBLIC_CASE_SCREENSHOT_ALT`, and optionally `PUBLIC_CASE_SCREENSHOT_CAPTION`. Use only an approved, redacted screenshot.
- **Walkthrough video:** Set all four: `PUBLIC_WALKTHROUGH_VIDEO_URL`, `PUBLIC_WALKTHROUGH_POSTER_URL`, `PUBLIC_WALKTHROUGH_CAPTIONS_URL`, and `PUBLIC_WALKTHROUGH_TRANSCRIPT_URL`. Loads on click only.
- **Scheduling link:** Set `PUBLIC_CALENDAR_URL` (must be `https://`) on the Worker. Shown **only** after a review request is durably saved. Clicking it is not a confirmed booking.
- **Verified public contact email:** Set `PUBLIC_CONTACT_EMAIL` to show it in the footer, Privacy, Terms, and error fallback.
- **Optional first-party analytics:** Set `PUBLIC_ANALYTICS_ENDPOINT` (relative path or `https://`). Sends only allowlisted event names (`review_cta_click`, `example_path_select`, `case_expand`, `review_start`, `review_saved`, `calendar_open`) with zero personal data. `review_saved` fires only for newly stored leads (never duplicates).

### Reading, updating, deleting, and purging leads
No public CRM dashboard, export route, or debug endpoint exists. Manage leads through authenticated Wrangler D1 access:

```bash
# Local database (omit --remote) or production (--remote)
npm run leads:list -- --remote
npm run leads:contacted -- <lead_id> --remote
npm run leads:delete -- <lead_id> --remote

# Retention purge (default 365 days since last contact; preview first, then add --confirm)
npm run leads:purge -- --days 365 --remote
npm run leads:purge -- --days 365 --confirm --remote

# Inspect failed/pending owner alerts and retry one (requires RESEND_API_KEY, EMAIL_FROM, EMAIL_TO)
npm run leads:failures -- --remote
npm run leads:retry -- <lead_id> --remote
```

### Daily manual inbox routine (if email alerts are off)
If `EMAIL_ENABLED="false"` at launch, run `npm run leads:list -- --remote` once per day, reply to each row with `status = 'new'`, and immediately run `npm run leads:contacted -- <lead_id> --remote`.

### Measurement framework
Track four stages separately (start manually):
1. **Review requests:** Rows saved in `leads` (or `review_saved` events where `duplicate: false`).
2. **Qualified enquiries:** Manual owner review confirming the coach has a real offer and existing interest.
3. **Confirmed calls:** Counted directly in your scheduling provider (not clicks on the calendar link).
4. **Signed clients:** Counted from written agreements / paid invoices.

## Deployment & Rollback (when ready)

```bash
# 1. Authenticate Wrangler (never commit tokens)
npx wrangler login

# 2. Create production D1 database and paste database_id into wrangler.jsonc
npx wrangler d1 create signtoscale-leads

# 3. Apply schema migrations to remote D1
npm run db:migrate:remote

# 4. Set required production secrets
npx wrangler secret put IP_HASH_SECRET
npx wrangler secret put SESSION_COOKIE_SECRET
# Optional (only if enabling Resend alerts):
npx wrangler secret put RESEND_API_KEY

# 5. Run launch check (must pass) and deploy
npm run deploy
```

**Rollback:** List previous Worker deployments with `npx wrangler deployments list` and roll back immediately with `npx wrangler rollback <version-id>`. D1 migrations are additive; back up remote data with `npx wrangler d1 export DB --remote --output=backup.sql` before any future schema changes.

## Launch Checklist

- [ ] Domain (`signtoscale.com`) and DNS control confirmed
- [ ] Free funnel review offer, CTA, and confirmation wording approved by founder
- [ ] Production Cloudflare D1 database created and `database_id` updated in `wrangler.jsonc`
- [ ] Owner can run `leads:list` and `leads:delete` against remote D1
- [ ] Verified inbox and owner alert configured (Resend) **or** daily manual CLI routine approved
- [ ] Privacy, Terms, legal entity name, governing jurisdiction, and retention period (default 12 months) reviewed
- [ ] Written client naming permission obtained before setting `CASE_CLIENT_NAME`
- [ ] Any optional portrait, screenshot, or walkthrough video approved and verified
