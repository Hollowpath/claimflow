import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the real API and web app on their own ports with their
 * own data folder, so they never touch `npm run dev` or `npm run demo`. Both
 * servers must start fresh: if a port is already taken, Playwright stops with
 * an "already used" error instead of testing somebody else's server.
 */
const apiPort = 3101;
const webPort = 5174;
const apiUrl = `http://127.0.0.1:${apiPort}`;
const webUrl = `http://127.0.0.1:${webPort}`;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: webUrl, trace: 'retain-on-failure' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: [
    {
      command: 'npm run demo -w @claimflow/api',
      url: `${apiUrl}/api/v1/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        PORT: String(apiPort),
        HOST: '127.0.0.1',
        CLAIMFLOW_DATA_DIR: '.local/e2e',
      },
    },
    {
      command: 'npm run dev -w @claimflow/web -- --host 127.0.0.1',
      url: webUrl,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        CLAIMFLOW_WEB_PORT: String(webPort),
        CLAIMFLOW_API_URL: apiUrl,
      },
    },
  ],
});
