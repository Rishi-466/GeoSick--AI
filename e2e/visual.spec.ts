import { test, expect } from '@playwright/test';

// Visual regression on five screens that show no live data. Baselines are Linux screenshots (the CI runner), made in
// the mcr.microsoft.com/playwright:v1.66.0-noble image with --update-snapshots; other systems skip these.
const screens = ['/about', '/privacy', '/symptoms', '/prescription', '/your-data'];

for (const path of screens) {
  test(`looks the same: ${path}`, async ({ page }, info) => {
    test.skip(process.platform !== 'linux', 'baselines are Linux screenshots');
    test.skip(info.project.name !== 'desktop', 'desktop only');
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'light' });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await expect(page).toHaveScreenshot(`${path.slice(1)}.png`, { fullPage: true, maxDiffPixelRatio: 0.01 });
  });
}
