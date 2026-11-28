import { test, expect } from '@playwright/test';
import { hasHorizontalOverflow, open } from './helpers';

const activeLabel = () =>
   (document.activeElement as HTMLElement | null)?.getAttribute('aria-label') ??
   (document.activeElement as HTMLElement | null)?.textContent?.trim() ??
   '';

test('keyboard tab order reaches brand, then every primary nav item, each with a visible focus ring', async ({ page }) => {
   await open(page, '/today');
   const expected = ['else. 홈', '오늘', '크리에이티브 레이더', '프로젝트', '라이브러리', '작업', '설정'];
   for (const label of expected) {
      await page.keyboard.press('Tab');
      expect(await page.evaluate(activeLabel)).toBe(label);
      const ring = await page.evaluate(() => {
         const s = getComputedStyle(document.activeElement!);
         return { shadow: s.boxShadow, outline: s.outlineStyle };
      });
      expect(ring.shadow !== 'none' || ring.outline !== 'none', `focus ring on ${label}`).toBe(true);
   }
});

test('Ctrl+B collapses the sidebar to icons and keeps focus on a control', async ({ page }) => {
   await open(page, '/today');
   await page.keyboard.press('Tab');
   await page.keyboard.press('Control+b');
   await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-state', 'collapsed');
   expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
   await page.mouse.move(700, 400);
   await page.keyboard.press('Escape');
   await expect(page).toHaveScreenshot('shell-collapsed.png', { animations: 'disabled' });
   await page.keyboard.press('Control+b');
   await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-state', 'expanded');
});

test('reduced motion disables the sidebar width transition', async ({ page }) => {
   await page.emulateMedia({ reducedMotion: 'reduce' });
   await open(page, '/today');
   const d = await page.locator('[data-slot="sidebar"] > div').first().evaluate((el) => getComputedStyle(el).transitionDuration);
   expect(parseFloat(d)).toBeLessThanOrEqual(0.00001 * 1000);
});

test('long Korean nav label truncates with ellipsis instead of overflowing', async ({ page }) => {
   await open(page, '/today');
   const label = page.locator('[data-nav-label][title="크리에이티브 레이더"]');
   const m = await label.evaluate((el) => ({ overflow: getComputedStyle(el).textOverflow, fits: el.scrollWidth <= el.parentElement!.clientWidth }));
   expect(m.overflow).toBe('ellipsis');
   expect(m.fits).toBe(true);
});

for (const theme of ['dark', 'light'] as const) {
   test(`shell today ${theme}`, async ({ page }) => {
      await open(page, `/today?theme=${theme}`);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await page.mouse.move(700, 400);
      await expect(page).toHaveScreenshot(`shell-today-${theme}.png`);
   });
}
