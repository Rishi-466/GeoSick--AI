import { test, expect } from '@playwright/test';

// Load once online, go offline, reload, and use an on-device feature: the service worker (public/sw.js) serves the app.
test('the Symptom Checker works after going offline and reloading', async ({ page, context }) => {
  test.setTimeout(90_000);
  await page.goto('/symptoms');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the worker, so this load's files are kept
  await page.locator('#symptoms').fill('sore throat and a mild fever since yesterday');
  await page.getByRole('button', { name: /Analy[sz]e My Symptoms/i }).click();
  await expect(page.getByRole('heading', { name: /Recommended next steps|next steps/i }).first()).toBeVisible({ timeout: 45_000 });

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('status').filter({ hasText: "You're offline" })).toBeVisible();
  await page.locator('#symptoms').fill('I have a cough and a runny nose');
  await page.getByRole('button', { name: /Analy[sz]e My Symptoms/i }).click();
  await expect(page.getByRole('heading', { name: /Recommended next steps|next steps/i }).first()).toBeVisible({ timeout: 45_000 });
  await page.goto('/no-such-page'); // any address opens the app offline
  await expect(page.getByRole('heading', { name: "There's nothing on this page" })).toBeVisible();
});
