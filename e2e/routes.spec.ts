import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';

// Skip the landing animation: it only plays on "/".
const screens: [string, RegExp][] = [
  ['/dashboard', /Dashboard · GeoSick/],
  ['/area-scan', /Area Scan · GeoSick/],
  ['/prescription', /Prescription Reader · GeoSick/],
  ['/symptoms', /Symptom Checker · GeoSick/],
  ['/mind-check', /Mind Check · GeoSick/],
  ['/history', /History · GeoSick/],
  ['/issues', /Local Issue Log · GeoSick/],
  ['/about', /How GeoSick works · GeoSick/],
  ['/privacy', /Privacy · GeoSick/],
  ['/contact', /Contact · GeoSick/],
  ['/your-data', /Your data · GeoSick/],
];

for (const [path, title] of screens) {
  test(`deep link ${path} opens its own screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle(title);
    await expect(page.getByRole('heading', { name: /There's nothing on this page/ })).toHaveCount(0);
  });
}

for (const path of ['/admin', '/profile', '/login', '/no-such-page']) {
  test(`${path} is not a screen`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveTitle('Page not found · GeoSick');
    await expect(page.getByRole('heading', { name: "There's nothing on this page" })).toBeVisible();
  });
}

test('no sign-in anywhere: the landing page opens the app', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open GeoSick' }).first().click({ timeout: 15_000 });
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText(/log ?in|sign ?in|password/i)).toHaveCount(0);
});

test('the Prescription Reader says it was tested on synthetic data only', async ({ page }) => {
  await page.goto('/prescription');
  await expect(page.getByText('Tested on synthetic data only', { exact: false })).toBeVisible();
});

test('an issue is saved in this browser and survives a reload', async ({ page }) => {
  await page.goto('/issues');
  await page.getByRole('button', { name: 'Save issue' }).click();
  await expect(page.getByRole('alert')).toHaveText('Say what the issue is and where it is.');
  await expect(page.getByRole('alert').locator('svg')).toHaveCount(1); // icon with the words, never colour alone
  await page.getByLabel('What is the issue?').fill('Standing water');
  await page.getByLabel('Where is it?').fill('Park gate');
  await page.getByRole('button', { name: 'Save issue' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Standing water' })).toBeVisible();
  page.once('dialog', d => d.accept());
  await page.goto('/your-data');
  await page.getByRole('button', { name: 'Delete all GeoSick data in this browser' }).click();
  await expect(page.getByRole('status')).toContainText('Deleted');
  await page.goto('/issues');
  await expect(page.getByRole('heading', { name: 'Standing water' })).toHaveCount(0);
});

test('menu links change the address', async ({ page, isMobile }) => {
  await page.goto('/dashboard');
  if (isMobile) await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Privacy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy' })).toBeVisible();
});

test('Your data downloads everything GeoSick keeps as JSON', async ({ page }) => {
  await page.goto('/issues');
  await page.getByLabel('What is the issue?').fill('Open drain');
  await page.getByLabel('Where is it?').fill('Main road');
  await page.getByRole('button', { name: 'Save issue' }).click();
  await page.goto('/your-data');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download everything (JSON)' }).click()]);
  const data = JSON.parse(readFileSync(await download.path(), 'utf8'));
  expect(data.storage.geosick_issues[0].what).toBe('Open drain');
});

test('the assistant works from the keyboard alone', async ({ page }) => {
  await page.goto('/dashboard');
  await page.getByRole('button', { name: 'Toggle Chatbot' }).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.type('open the globe');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/explore$/, { timeout: 15_000 });
});

test('three.js and the globe load only on the Globe screen', async ({ page }) => {
  const globe: string[] = [];
  page.on('request', r => { if (/\/assets\/GlobePage-/.test(r.url())) globe.push(r.url()); });
  await page.goto('/dashboard');
  await page.waitForLoadState('networkidle');
  expect(globe).toEqual([]);
  await page.goto('/explore');
  await expect.poll(() => globe.length).toBeGreaterThan(0);
});

test('a file that is not a picture gets a clear message, with an icon, before any analysis', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  for (const path of ['/area-scan', '/prescription']) {
    await page.goto(path);
    await page.locator('input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'image/jpeg', buffer: Buffer.from('not an image') });
    await expect(page.getByRole('alert')).toContainText("isn't a photo this browser can open");
    await expect(page.getByRole('alert').locator('svg')).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test('the dashboard asks for location only when the visitor presses the button', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).geoCalls = 0;
    navigator.geolocation.getCurrentPosition = (_ok, fail) => { (window as any).geoCalls++; fail?.({ code: 1, message: 'denied' } as GeolocationPositionError); };
  });
  await page.goto('/dashboard');
  const button = page.getByRole('button', { name: 'Use my location' });
  await expect(button).toBeVisible();
  expect(await page.evaluate(() => (window as any).geoCalls)).toBe(0);
  await button.click();
  expect(await page.evaluate(() => (window as any).geoCalls)).toBe(1);
  await expect(page.getByText('Allow location access to see live weather')).toBeVisible();
});

test('the dashboard loads live conditions straight away once location is allowed', async ({ page, context }) => {
  await context.grantPermissions(['geolocation']);
  await page.addInitScript(() => {
    (window as any).geoCalls = 0;
    navigator.geolocation.getCurrentPosition = () => { (window as any).geoCalls++; };
  });
  await page.goto('/dashboard');
  await expect.poll(() => page.evaluate(() => (window as any).geoCalls)).toBe(1);
  await expect(page.getByRole('button', { name: 'Use my location' })).toHaveCount(0);
});
