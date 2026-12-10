import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';

process.env.WRANGLER_SEND_METRICS ??= 'false';

const here = p => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  plugins: [cloudflareTest({
    wrangler: { configPath: here('../../cloud/wrangler.toml') },
    remoteBindings: false, // AI binding stays a local stub that throws; ai.test.mjs injects a fake AI
  })],
  test: { include: [here('./*.test.mjs')] },
});
