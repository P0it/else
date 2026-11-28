import { test, expect } from '@playwright/test';
import { hasHorizontalOverflow, open, pinAssets, pinCreative, pinJobs } from './helpers';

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
   await pinJobs(page);
   await pinCreative(page);
   await pinAssets(page);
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
      await pinJobs(page);
      await pinCreative(page);
      await pinAssets(page);
   await pinAssets(page);
      await open(page, `/today?theme=${theme}`);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      await page.mouse.move(700, 400);
      await expect(page).toHaveScreenshot(`shell-today-${theme}.png`);
   });
}

for (const theme of ['dark', 'light'] as const) {
   test(`sidebar and shell gutter use --surface-sidebar and differ from the content surface (${theme})`, async ({ page }) => {
      await open(page, `/today?theme=${theme}`);
      const c = await page.evaluate(() => {
         const probe = document.createElement('div');
         probe.style.background = 'var(--surface-sidebar)';
         document.body.appendChild(probe);
         const token = getComputedStyle(probe).backgroundColor;
         probe.remove();
         return {
            token,
            sidebar: getComputedStyle(document.querySelector('[data-sidebar="sidebar"]')!).backgroundColor,
            gutter: getComputedStyle(document.querySelector('#main')!.parentElement!).backgroundColor,
            main: getComputedStyle(document.querySelector('#main')!).backgroundColor,
         };
      });
      expect(c.sidebar).toBe(c.token);
      expect(c.gutter).toBe(c.token);
      expect(c.main).not.toBe(c.token);
   });
}

test('reduced motion: theme switch applies inherited text color immediately (no stuck transitions)', async ({ page }) => {
   await page.emulateMedia({ reducedMotion: 'reduce' });
   await page.goto('/gallery?theme=light', { waitUntil: 'domcontentloaded' });
   await page.locator('#brand-title').waitFor();
   const c = await page.evaluate(() => ({
      heading: getComputedStyle(document.querySelector('#brand-title')!).color,
      body: getComputedStyle(document.body).color,
      prop: getComputedStyle(document.body).transitionProperty + ' ' + getComputedStyle(document.body).transitionDuration,
   }));
   expect(c.body, c.prop).toBe('rgb(18, 18, 20)');
   expect(c.heading).toBe('rgb(18, 18, 20)');
});

for (const theme of ['dark', 'light'] as const) {
   test(`active nav item text and icon use the theme accent (${theme})`, async ({ page }) => {
      await open(page, `/projects?theme=${theme}`);
      const c = await page.evaluate(() => {
         const probe = document.createElement('span');
         probe.style.color = 'var(--accent-primary)';
         document.body.appendChild(probe);
         const accent = getComputedStyle(probe).color;
         probe.remove();
         const active = document.querySelector('a[aria-current="page"][data-sidebar="menu-button"]') as HTMLElement;
         const idle = document.querySelector('a[href="/today"][data-sidebar="menu-button"]') as HTMLElement;
         return {
            accent,
            activeText: getComputedStyle(active).color,
            activeIcon: getComputedStyle(active.querySelector('svg')!).color,
            idleText: getComputedStyle(idle).color,
         };
      });
      expect(c.activeText).toBe(c.accent);
      expect(c.activeIcon).toBe(c.accent);
      expect(c.idleText).not.toBe(c.accent);
   });
}
