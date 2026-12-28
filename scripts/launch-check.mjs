/**
 * Pre-launch readiness check.
 * Fails (exit code 1) while required production details remain unconfigured.
 */

import fs from 'node:fs';
import path from 'node:path';

const checks = [];
function requireCheck(label, ok, fix) {
  checks.push({ label, ok, fix });
}

const wranglerText = fs.readFileSync(path.resolve('wrangler.jsonc'), 'utf8');
const hasRealD1Id =
  !wranglerText.includes('00000000-0000-0000-0000-000000000000') &&
  /"database_id"\s*:\s*"[0-9a-f-]{36}"/i.test(wranglerText);

const siteUrl = (process.env.PUBLIC_SITE_URL ?? '').trim();
const contactEmail = (process.env.PUBLIC_CONTACT_EMAIL ?? '').trim();
const emailEnabled = (process.env.EMAIL_ENABLED ?? 'false').trim() === 'true';
const manualInboxApproved =
  (process.env.LAUNCH_MANUAL_INBOX_APPROVED ?? '').trim() === 'true';
const legalReviewed = (process.env.LAUNCH_LEGAL_REVIEWED ?? '').trim() === 'true';
const offerApproved = (process.env.LAUNCH_OFFER_APPROVED ?? '').trim() === 'true';
const domainVerified = (process.env.LAUNCH_DOMAIN_VERIFIED ?? '').trim() === 'true';
const privacyLegalName = (process.env.LAUNCH_LEGAL_ENTITY_CONFIRMED ?? '').trim() === 'true';

requireCheck(
  'Cloudflare D1 database created and ID set in wrangler.jsonc',
  hasRealD1Id,
  'Create DB with `npx wrangler d1 create signtoscale-leads` and update `database_id` in wrangler.jsonc.',
);
requireCheck(
  'Production site URL confirmed',
  domainVerified && /^https:\/\/signtoscale\.com$/i.test(siteUrl || 'https://signtoscale.com'),
  'Confirm domain & DNS control and set LAUNCH_DOMAIN_VERIFIED=true and PUBLIC_SITE_URL.',
);
requireCheck(
  'Public contact email configured',
  /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contactEmail),
  'Set PUBLIC_CONTACT_EMAIL to a verified inbox owned by SignToScale.',
);
requireCheck(
  'Lead alert path ready (email alerts enabled OR daily manual inbox check approved)',
  emailEnabled || manualInboxApproved,
  'Enable EMAIL_ENABLED=true with Resend secrets, or set LAUNCH_MANUAL_INBOX_APPROVED=true after agreeing on daily CLI checks.',
);
requireCheck(
  'Free funnel review offer wording approved by founder',
  offerApproved,
  'Approve src/content/site.ts offer/CTA/confirmation copy and set LAUNCH_OFFER_APPROVED=true.',
);
requireCheck(
  'Privacy, Terms, legal name, jurisdiction, and retention policy reviewed',
  legalReviewed && privacyLegalName,
  'Review src/pages/privacy.astro and src/pages/terms.astro and set LAUNCH_LEGAL_REVIEWED=true and LAUNCH_LEGAL_ENTITY_CONFIRMED=true.',
);

const failed = checks.filter((c) => !c.ok);
for (const c of checks) {
  console.log(`${c.ok ? '[PASS]' : '[FAIL]'} ${c.label}`);
  if (!c.ok) console.log(`       -> ${c.fix}`);
}

if (failed.length > 0) {
  console.error(`\nLaunch check failed: ${failed.length} item(s) still require owner confirmation.`);
  process.exit(1);
}

console.log('\nAll launch checks passed.');
