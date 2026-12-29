import { defineConfig, devices } from '@playwright/test';

const PORT = 8789;
// Drives the real Worker. wrangler builds the listings and cards first.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'off', contextOptions: { reducedMotion: 'reduce' } },
  projects: [
    { name: 'desktop', testIgnore: '**/mcp.spec.ts', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', testIgnore: '**/mcp.spec.ts', use: { ...devices['Pixel 7'] } },
    { name: 'mcp', testMatch: '**/mcp.spec.ts' }, // protocol only, no browser
  ],
  webServer: { command: `npx wrangler dev --port ${PORT}`, url: `http://localhost:${PORT}/`, reuseExistingServer: !process.env.CI, timeout: 60_000 },
});
