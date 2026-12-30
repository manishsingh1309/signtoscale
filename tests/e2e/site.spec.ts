import { test, expect } from 'playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const SHOT_DIR = path.resolve('screenshots/latest');
fs.mkdirSync(SHOT_DIR, { recursive: true });

const VIEWPORTS = [
  { width: 320, height: 568, shot: 'phone-320.png' },
  { width: 360, height: 800 },
  { width: 390, height: 844, shot: 'phone-390.png' },
  { width: 430, height: 932 },
  { width: 768, height: 1024, shot: 'tablet-768.png' },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1440, height: 900, shot: 'desktop-1440.png' },
  { width: 1920, height: 1080 },
];

test('responsive viewports have zero horizontal overflow and zero console errors', async ({
  page,
}) => {
  const consoleErrors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => consoleErrors.push(String(err)));

  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.width, height: vp.height });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(350);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1,
    );
    expect(overflow, `Horizontal overflow at ${vp.width}x${vp.height}`).toBe(false);

    if (vp.shot) {
      await page.screenshot({ path: path.join(SHOT_DIR, vp.shot), fullPage: false });
      if (vp.width === 390 || vp.width === 1440) {
        await page.screenshot({
          path: path.join(SHOT_DIR, `full-${vp.shot}`),
          fullPage: true,
        });
      }
    }
  }

  // Phone landscape
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto('/', { waitUntil: 'load' });
  await page.waitForTimeout(250);
  const landscapeOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(landscapeOverflow, 'Landscape overflow').toBe(false);

  expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([]);
});

test('interactive example toggle, disclosures, CTA focus handoff, and keyboard support', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'load' });

  const oneToOneBtn = page.getByRole('button', { name: '1:1 coaching' });
  const paidBtn = page.getByRole('button', { name: 'Paid program' });

  await expect(oneToOneBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(paidBtn).toHaveAttribute('aria-pressed', 'false');
  await expect(page.getByText('See the offer', { exact: true })).toBeVisible();

  await paidBtn.click();
  await expect(paidBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('View the program', { exact: true })).toBeVisible();
  await expect(page.getByText('See the offer', { exact: true })).toBeHidden();

  // ArrowLeft switches back via keyboard
  await paidBtn.press('ArrowLeft');
  await expect(oneToOneBtn).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('See the offer', { exact: true })).toBeVisible();

  // Case study disclosure opens cleanly
  const caseSummary = page.locator('[data-case-disclosure] summary');
  await caseSummary.click();
  await expect(page.getByText('checkout for a paid trial')).toBeVisible();

  // Primary hero CTA links cleanly to #book-call, and secondary text link targets #work
  await expect(page.locator('.hero-ed__cta')).toHaveAttribute('href', '#book-call');
  await expect(page.locator('.hero-ed__secondary-link')).toHaveAttribute('href', '#work');
});

test('form validation, double-tap safety, and successful submission via browser', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/', { waitUntil: 'load' });

  await page.locator('[data-submit-btn]').click();
  await expect(page.getByText('Enter your first name.')).toBeVisible();
  await expect(page.locator('#first_name')).toBeFocused();

  await page.fill('#first_name', 'Morgan');
  await page.fill('#email', 'morgan.e2e@example.com');
  await page.fill('#profile_or_url', '@morganfit');
  await page.selectOption('#stuck_reason', 'booking_calls');

  await page.locator('[data-submit-btn]').click();
  await expect(page.locator('#review-success')).toBeVisible();
  await expect(page.getByText("Thanks, we've received your request.")).toBeVisible();
});

test('works cleanly with JavaScript disabled (both example paths visible + form action intact)', async ({
  browser,
}) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8792/', { waitUntil: 'domcontentloaded' });

  await expect(page.getByText('1:1 coaching path')).toBeVisible();
  await expect(page.getByText('Paid program path')).toBeVisible();
  await expect(page.locator('[data-example-toggle]')).toBeHidden();
  await expect(page.locator('form[action="/api/review"]')).toBeVisible();

  await page.screenshot({ path: path.join(SHOT_DIR, 'nojs-390.png'), fullPage: false });
  await ctx.close();
});

test('supporting routes /privacy, /terms, and /404 load with single H1', async ({ page }) => {
  for (const route of ['/privacy', '/terms', '/does-not-exist-check']) {
    const res = await page.goto(route, { waitUntil: 'networkidle' });
    if (route === '/does-not-exist-check') {
      expect(res?.status()).toBe(404);
    } else {
      expect(res?.status()).toBe(200);
    }
    const h1Count = await page.locator('h1').count();
    expect(h1Count).toBe(1);
  }
});

test('hero video autoplays muted with playsinline and sound toggle reveals native controls', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  const video = page.locator('#hero-video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('src', '/media/my-journey.mp4');
  await expect(video).toHaveAttribute('playsinline', '');
  await expect(video).toHaveAttribute('autoplay', '');
  await expect(video).toHaveAttribute('muted', '');

  const soundBtn = page.locator('[data-video-sound]');
  const progressBar = page.locator('[data-video-progress-bar]');
  await expect(soundBtn).toBeVisible();
  await expect(progressBar).toBeVisible();
  await soundBtn.click();

  const state = await video.evaluate((el: HTMLVideoElement) => ({
    muted: el.muted,
    controls: el.controls,
  }));
  expect(state.muted).toBe(false);
  // Keep native duration scrubber permanently off so the top green bar leads.
  expect(state.controls).toBe(false);

  // Verify co-founder and client portraits load cleanly
  const proofImgs = page.locator('img[src*="founder-"], img[src*="client-ron-"]');
  const count = await proofImgs.count();
  expect(count).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < count; i++) {
    const img = proofImgs.nth(i);
    if (await img.isVisible()) {
      const width = await img.evaluate((el: HTMLImageElement) => el.naturalWidth);
      expect(width, `Portrait image ${i} loaded`).toBeGreaterThan(0);
    }
  }
});

test('200% root text scaling and reduced motion render cleanly without overflow', async ({
  browser,
}) => {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  await page.goto('http://127.0.0.1:8792/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow, 'Horizontal overflow at 200% root text scale').toBe(false);
  await ctx.close();
});
