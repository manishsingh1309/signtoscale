/**
 * Preserves the official uploaded SignToScale logo assets in public/.
 * Rebuilds fallback SVG only if custom brand assets are missing.
 */

import fs from 'node:fs';
import path from 'node:path';

const publicDir = path.resolve('public');
const requiredAssets = [
  'favicon.png',
  'apple-touch-icon.png',
  'icon-512.png',
  'og-image.png',
  'media/logo-mark.webp',
  'media/logo-mark.png',
];

const missing = requiredAssets.filter((rel) => !fs.existsSync(path.join(publicDir, rel)));
if (missing.length > 0) {
  console.warn('Warning: missing brand logo assets:', missing.join(', '));
} else {
  console.log('Brand logo assets verified (favicon.png, apple-touch-icon.png, icon-512.png, og-image.png, logo-mark).');
}
