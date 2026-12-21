import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';

// Voice typing with Chrome's fake microphone playing a recorded sentence: Whisper tiny runs in the page.
test.use({
  permissions: ['microphone'],
  launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${resolve('ml/eval/speech/s1.wav')}`] },
});

test('voice typing writes what was said into the Symptom Checker, on the device', async ({ page, browserName }, info) => {
  test.skip(browserName !== 'chromium' || info.project.name !== 'desktop', 'Chrome fake microphone, desktop only');
  test.setTimeout(120_000);
  const outside: string[] = [];
  page.on('request', r => { if (!/^(http:\/\/127\.0\.0\.1|blob:|data:)/.test(r.url())) outside.push(r.url()); });
  await page.goto('/symptoms');
  await page.getByRole('button', { name: 'Speak instead of typing (on your device)' }).click();
  await page.waitForTimeout(5000);
  await page.getByRole('button', { name: 'Stop and write what I said' }).click();
  await expect(page.locator('#symptoms')).toHaveValue(/fever/i, { timeout: 90_000 });
  expect(outside).toEqual([]); // the audio and the model stay on this machine
});
