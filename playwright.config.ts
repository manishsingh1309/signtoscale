import { defineConfig } from 'playwright/test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const preinstalledChromium = path.join(
  os.homedir(),
  'Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
);

const launchOptions =
  !process.env.PLAYWRIGHT_DOWNLOAD_BROWSERS && fs.existsSync(preinstalledChromium)
    ? { executablePath: preinstalledChromium }
    : undefined;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:8792',
    trace: 'off',
    launchOptions,
  },
});
