import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// axe on every screen, light and dark: no serious or critical issue is allowed.
const screens = ['/', '/dashboard', '/explore', '/area-scan', '/prescription', '/checkup', '/symptoms', '/mind-check', '/briefing', '/water-log', '/issues', '/history', '/about', '/privacy', '/contact', '/your-data', '/no-such-page'];

for (const scheme of ['light', 'dark'] as const) {
  for (const path of screens) {
    test(`axe ${path} (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
      await page.goto(path);
      await page.waitForTimeout(800);
      const { violations } = await new AxeBuilder({ page }).analyze();
      const bad = violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
      expect(await page.locator('main').count()).toBeLessThanOrEqual(1); // one main landmark, never nested
      expect(bad.map(v => `${v.id}: ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }
}

test('axe on the open assistant', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Toggle Chatbot' }).click();
  await page.waitForTimeout(800); // let the panel finish fading in
  const { violations } = await new AxeBuilder({ page }).include('[role=log]').analyze();
  expect(violations.filter(v => v.impact === 'serious' || v.impact === 'critical').map(v => v.id)).toEqual([]);
});
