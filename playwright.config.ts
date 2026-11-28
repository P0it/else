import { defineConfig } from '@playwright/test';

/**
 * Visual regression + keyboard + a11y for else/ui.
 * Baselines live in tests/e2e/__screenshots__/<project>/ and are only updated after owner approval
 * (`pnpm test:e2e:update`). Never update them to hide a regression (CLAUDE.md UI governance).
 */
export default defineConfig({
   testDir: 'tests/e2e',
   snapshotPathTemplate: '{testDir}/__screenshots__/{projectName}/{arg}{ext}',
   fullyParallel: false,
   workers: 2,
   retries: 0,
   reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
   expect: {
      toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide', scale: 'css' },
   },
   use: {
      baseURL: 'http://127.0.0.1:5173',
      deviceScaleFactor: 1,
      colorScheme: 'dark',
      locale: 'ko-KR',
      timezoneId: 'Asia/Seoul',
      trace: 'retain-on-failure',
   },
   projects: [
      { name: 'desktop-1440', use: { viewport: { width: 1440, height: 900 } } },
      { name: 'desktop-1280', use: { viewport: { width: 1280, height: 800 } } },
   ],
   webServer: {
      command: 'pnpm dev',
      url: 'http://127.0.0.1:5173',
      reuseExistingServer: true,
      timeout: 60_000,
   },
});
