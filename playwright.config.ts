import { defineConfig } from '@playwright/test';

/**
 * Visual regression + keyboard + a11y for else/ui.
 * Baselines live in tests/e2e/__screenshots__/<project>/ and are only updated after owner approval
 * (`pnpm test:e2e:update`). Never update them to hide a regression (CLAUDE.md UI governance).
 */
export default defineConfig({
   testDir: 'tests/e2e',
   // per-OS baselines: font rendering differs between Windows and macOS, so each keeps its own set
   snapshotPathTemplate: '{testDir}/__screenshots__/{platform}/{projectName}/{arg}{ext}',
   fullyParallel: false,
   workers: 2,
   retries: 0,
   reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
   expect: {
      toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide', scale: 'css' },
   },
   use: {
      baseURL: 'http://127.0.0.1:5183',
      deviceScaleFactor: 1,
      colorScheme: 'dark',
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      trace: 'retain-on-failure',
      // macOS: chromium-headless-shell's GPU helper crashes ("icudtl.dat not found in bundle") when the
      // runner starts from the pnpm/.bin shim on this machine. Full Chromium (new headless) is stable.
      // Windows keeps headless-shell so its existing baselines stay valid.
      ...(process.platform === 'darwin' ? { channel: 'chromium' } : {}),
   },
   projects: [
      { name: 'desktop-1440', use: { viewport: { width: 1440, height: 900 } } },
      { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
   ],
   // Isolated ports + fresh temp workspace (scripts/e2e-server.mjs); never reuses the owner's dev server.
   webServer: {
      command: 'node scripts/e2e-server.mjs',
      url: 'http://127.0.0.1:5183/api/health', // via the Vite proxy: waits for web + API
      reuseExistingServer: false,
      timeout: 90_000,
   },
});
