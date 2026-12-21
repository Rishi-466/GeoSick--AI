import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';

// The Content-Security-Policy the live site sends (written by cloudflare/prepare.mjs). Every screen, the globe
// included, must load under it without a single blocked script or style.
const file = '.cloudflare/headers.json';
const screens = ['/', '/dashboard', '/explore', '/area-scan', '/prescription', '/symptoms', '/mind-check', '/water-log', '/issues', '/about', '/briefing', '/history', '/your-data', '/privacy', '/contact'];

test('every screen loads under the live Content-Security-Policy', async ({ page }) => {
  test.setTimeout(120_000);
  test.skip(!existsSync(file), 'run `node cloudflare/prepare.mjs` after the build');
  const csp = JSON.parse(readFileSync(file, 'utf8'))['Content-Security-Policy'];
  expect(csp).not.toContain('unsafe-inline');
  await page.route('**/*', async route => {
    const res = await route.fetch();
    const headers = route.request().resourceType() === 'document' ? { ...res.headers(), 'content-security-policy': csp } : res.headers();
    await route.fulfill({ response: res, headers });
  });
  const blocked: string[] = [];
  await page.exposeFunction('reportCsp', (s: string) => blocked.push(s));
  await page.addInitScript(() => document.addEventListener('securitypolicyviolation', e =>
    (window as any).reportCsp(`${location.pathname}: ${e.effectiveDirective} ${e.blockedURI}`)));
  for (const path of screens) {
    await page.goto(path);
    await page.waitForTimeout(1500);
  }
  expect(blocked).toEqual([]);
});
