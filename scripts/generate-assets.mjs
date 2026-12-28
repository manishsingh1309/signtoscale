/**
 * Generates original brand-palette visual assets in public/:
 * Exact VEED.io green (#96FF1A) + deep dark forest ink (#083300) on matte dark (#090C0B).
 */

import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const publicDir = path.resolve('public');
fs.mkdirSync(publicDir, { recursive: true });

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <rect width="64" height="64" rx="16" fill="#090C0B"/>
  <rect x="2" y="2" width="60" height="60" rx="14" fill="none" stroke="#253027" stroke-width="2"/>
  <text x="32" y="42" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-weight="700" font-size="34" letter-spacing="-1.5" fill="#FAFCFA">S</text>
  <line x1="16" y1="50" x2="48" y2="50" stroke="#96FF1A" stroke-width="3.5" stroke-linecap="round"/>
</svg>
`;

fs.writeFileSync(path.join(publicDir, 'favicon.svg'), faviconSvg, 'utf8');

await sharp(Buffer.from(faviconSvg))
  .resize(180, 180)
  .png({ compressionLevel: 9 })
  .toFile(path.join(publicDir, 'apple-touch-icon.png'));

const ogSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="#090C0B"/>
  <rect x="48" y="48" width="1104" height="534" rx="18" fill="none" stroke="#253027" stroke-width="2"/>

  <text x="96" y="136" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="34" font-weight="650" letter-spacing="-0.8" fill="#FAFCFA">SignTo<tspan fill="#96FF1A">Scale</tspan></text>

  <text x="96" y="294" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="68" font-weight="600" letter-spacing="-2" fill="#FAFCFA">Turn more enquiries</text>
  <text x="96" y="378" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="68" font-weight="600" letter-spacing="-2" fill="#FAFCFA">into <tspan fill="#96FF1A">paying clients.</tspan></text>

  <circle cx="104" cy="468" r="6" fill="#96FF1A"/>
  <line x1="110" y1="468" x2="354" y2="468" stroke="#96FF1A" stroke-width="2.5"/>
  <circle cx="360" cy="468" r="5" fill="#090C0B" stroke="#96FF1A" stroke-width="2.5"/>
  <text x="386" y="476" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif" font-size="25" font-weight="450" fill="#B9C4B6">Offer pages, booking, checkout and follow-up</text>
</svg>
`;

await sharp(Buffer.from(ogSvg))
  .resize(1200, 630)
  .png({ compressionLevel: 9 })
  .toFile(path.join(publicDir, 'og-image.png'));

console.log('Generated public/favicon.svg, public/apple-touch-icon.png, and public/og-image.png');
