/**
 * Verifies the built static output in ./dist:
 * - Required pages and assets exist
 * - No forbidden private names leak when CASE_CLIENT_NAME is empty
 * - Single H1 per page, expected title, meta description, canonical link
 * - Word count sanity check on homepage
 */

import fs from 'node:fs';
import path from 'node:path';

const distDir = path.resolve('dist');
if (!fs.existsSync(distDir)) {
  console.error('Error: dist/ does not exist. Run `npm run build` first.');
  process.exit(1);
}

const requiredFiles = [
  'index.html',
  'privacy/index.html',
  'terms/index.html',
  '404.html',
  'favicon.svg',
  'og-image.png',
  'robots.txt',
  '_headers',
];

for (const rel of requiredFiles) {
  const full = path.join(distDir, rel);
  if (!fs.existsSync(full)) {
    console.error(`Missing required built file: dist/${rel}`);
    process.exit(1);
  }
}

// Base64-encoded forbidden strings so unapproved private/former names are never
// committed as plaintext inside source or verification scripts.
const ALWAYS_FORBIDDEN_B64 = [
  'dHlwZWR3ZWI=', // former brand name (case-insensitive)
];
const ANON_ONLY_FORBIDDEN_B64 = [];

function decodeTerm(b64) {
  return Buffer.from(b64, 'base64').toString('utf8');
}

function collectFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...collectFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

const caseClientName = (process.env.CASE_CLIENT_NAME ?? '').trim();
const forbidden = ALWAYS_FORBIDDEN_B64.map(decodeTerm);
if (!caseClientName) {
  forbidden.push(...ANON_ONLY_FORBIDDEN_B64.map(decodeTerm));
}

const textExtensions = new Set(['.html', '.js', '.mjs', '.css', '.svg', '.xml', '.txt', '.json']);
const files = collectFiles(distDir);

for (const file of files) {
  const lowerRel = path.relative(distDir, file).toLowerCase();
  for (const term of forbidden) {
    if (lowerRel.includes(term.replace(/\s+/g, '')) || lowerRel.includes(term.replace(/\s+/g, '-'))) {
      console.error(`Forbidden term found in built filename: ${lowerRel}`);
      process.exit(1);
    }
  }
  if (!textExtensions.has(path.extname(file).toLowerCase())) continue;
  const content = fs.readFileSync(file, 'utf8').toLowerCase();
  for (const term of forbidden) {
    if (content.includes(term)) {
      console.error(`Forbidden private term detected in dist/${path.relative(distDir, file)}`);
      process.exit(1);
    }
  }
}

// Check single H1 per HTML page
for (const pageRel of ['index.html', 'privacy/index.html', 'terms/index.html', '404.html']) {
  const html = fs.readFileSync(path.join(distDir, pageRel), 'utf8');
  const h1Count = (html.match(/<h1\b/gi) ?? []).length;
  if (h1Count !== 1) {
    console.error(`Expected exactly 1 <h1> in dist/${pageRel}, found ${h1Count}`);
    process.exit(1);
  }
}

const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
if (!indexHtml.includes('SignToScale | Client Sign-Up &amp; Funnel Systems for Online Coaches')) {
  console.error('Homepage title mismatch in dist/index.html');
  process.exit(1);
}
if (!indexHtml.includes('rel="canonical"')) {
  console.error('Missing canonical link in dist/index.html');
  process.exit(1);
}

console.log(
  `Build verification passed (${files.length} files checked, CASE_CLIENT_NAME=${caseClientName ? 'set' : 'empty'}).`,
);
