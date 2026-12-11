import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

process.env.WRANGLER_SEND_METRICS ??= 'false';

const here = p => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: here('../../cloud/wrangler.toml') },
    remoteBindings: false, // AI binding stays a local stub that throws; ai.test.mjs injects a fake AI
    // Relay: a silent socket counts as dead after 1 s instead of 20 s, so stale-host tests stay fast
    miniflare: { bindings: { RELAY_STALE_MS: '1000' } },
  })],
  test: { include: [here('./*.test.mjs')] },
});
