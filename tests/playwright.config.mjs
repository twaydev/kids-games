// Playwright e2e config for Đảo Khủng Long. Run from tests/: `npm run test:e2e`.
// Starts two servers: a static server for the repo root (emulating Vercel cleanUrls)
// and the sync Worker (cloud/worker.js) via `wrangler dev --local`.
import { defineConfig, devices } from '@playwright/test';
import os from 'node:os';

export const WEB_PORT = +(process.env.E2E_WEB_PORT || 4173);
export const SYNC_PORT = +(process.env.E2E_SYNC_PORT || 8788);
const CI = !!process.env.CI;

// Optional: point at a preinstalled Chromium when Playwright's own download is missing,
// e.g. PW_CHROMIUM=/opt/pw-browsers/chromium
const exe = process.env.PW_CHROMIUM || undefined;

export default defineConfig({
  testDir: './e2e',
  outputDir: './test-results',
  fullyParallel: true,
  // One worker per core: each test drives a CPU-rendered (SwiftShader) WebGL page.
  // CI: máy GitHub vẽ WebGL bằng CPU chậm hơn nhiều, nên chia test ra 4 máy (--shard) và mỗi máy chỉ chạy 2 test cùng lúc.
  workers: process.env.E2E_WORKERS ? +process.env.E2E_WORKERS : CI ? 2 : Math.max(2, os.availableParallelism()),
  retries: CI ? 1 : 0,
  timeout: CI ? 240_000 : 90_000, // SwiftShader renders the 3D game at ~5-8 fps, more so with 4 workers on 4 cores
  expect: { timeout: CI ? 30_000 : 15_000 },
  forbidOnly: CI,
  reporter: CI ? [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]] : [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    viewport: { width: 800, height: 600 },
    trace: 'retain-on-failure',
    reducedMotion: 'reduce', // the game honours it: no infinite CSS animations, so clicks see stable elements
    serviceWorkers: 'block',
    launchOptions: {
      executablePath: exe,
      // Fake mic (auto-allowed) for the pronunciation check; SwiftShader WebGL in headless mode.
      args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', '--autoplay-policy=no-user-gesture-required', '--enable-unsafe-swiftshader'],
    },
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 800, height: 600 }, deviceScaleFactor: 1 } }],
  webServer: [
    {
      command: `node e2e/server.mjs`,
      env: { PORT: String(WEB_PORT) },
      url: `http://localhost:${WEB_PORT}/dino/`,
      reuseExistingServer: !CI,
      timeout: 20_000,
    },
    {
      command: `rm -rf .wrangler-e2e-${SYNC_PORT} && npx wrangler dev -c e2e/wrangler.e2e.toml --local --ip 127.0.0.1 --port ${SYNC_PORT} --persist-to .wrangler-e2e-${SYNC_PORT} --log-level warn`,
      env: { WRANGLER_SEND_METRICS: 'false', CLOUDFLARE_API_TOKEN: '', NO_UPDATE_NOTIFIER: '1' },
      url: `http://127.0.0.1:${SYNC_PORT}/island/kidstway-dinoisland-v2`,
      reuseExistingServer: !CI,
      timeout: CI ? 240_000 : 90_000,
    },
  ],
});
