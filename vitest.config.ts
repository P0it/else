import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';

/**
 * Two projects, run one after the other by `pnpm test` (see package.json):
 * server tests spawn FFmpeg encodes and hash files, which saturates the CPU; running them next to the jsdom
 * tests made UI waits (findBy*, 1 s) and test timeouts fail at random. Separating them keeps both deterministic.
 */
export default defineConfig({
   plugins: [react()],
   resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
   test: {
      globals: true,
      setupFiles: ['tests/setup.ts'],
      css: false,
      testTimeout: 15000,
      projects: [
         { extends: true, test: { name: 'unit', environment: 'jsdom', include: ['tests/unit/**/*.test.{ts,tsx}', 'tests/lint/**/*.test.ts'] } },
         { extends: true, test: { name: 'server', environment: 'node', include: ['tests/server/**/*.test.ts'], fileParallelism: false } },
      ],
   },
});
