/**
 * Boots a local Wrangler server backed by a temporary migrated D1 database,
 * runs the Playwright browser suite (including screenshot capture), and tears down cleanly.
 */

import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PORT = 8792;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const tmpState = fs.mkdtempSync(path.join(os.tmpdir(), 'sts-e2e-'));

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

let wranglerProc = null;

try {
  execFileSync(
    'npx',
    ['wrangler', 'd1', 'migrations', 'apply', 'DB', '--local', '--persist-to', tmpState],
    { stdio: 'pipe', env: { ...process.env, CI: 'true' } },
  );

  wranglerProc = spawn(
    'npx',
    [
      'wrangler',
      'dev',
      '--local',
      '--persist-to',
      tmpState,
      '--ip',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--var',
      `SITE_ORIGIN:${BASE_URL}`,
      '--var',
      'ALLOW_LOCAL_ORIGIN:true',
      '--var',
      'EMAIL_ENABLED:false',
      '--var',
      'IP_HASH_SECRET:e2e-ip-hash-secret-at-least-32-characters',
      '--var',
      'SESSION_COOKIE_SECRET:e2e-cookie-secret-at-least-32-characters',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );

  await waitForServer(`${BASE_URL}/`);

  execFileSync('npx', ['playwright', 'test'], {
    stdio: 'inherit',
    env: { ...process.env, E2E_BASE_URL: BASE_URL },
  });
} finally {
  if (wranglerProc) wranglerProc.kill('SIGTERM');
  fs.rmSync(tmpState, { recursive: true, force: true });
}
