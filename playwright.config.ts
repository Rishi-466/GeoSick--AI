import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the production build (vite preview). Vite preview answers every path with the app, so
// HTTP status codes (404 for unknown addresses) are checked on the live Worker instead; see README "Checks".
const PORT = 4318;

export default defineConfig({
  testDir: 'e2e',
  timeout: 60_000, // the globe screens need longer on a busy machine
  retries: 0, // a flaky test should fail loudly, not pass on a second try
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: { command: `npx vite preview --port ${PORT} --strictPort --host 127.0.0.1`, url: `http://127.0.0.1:${PORT}/dashboard`, reuseExistingServer: !process.env.CI },
});
