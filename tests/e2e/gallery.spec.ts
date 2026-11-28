import { test, expect } from '@playwright/test';
import { SECTIONS, hasHorizontalOverflow, open, scrollToSection } from './helpers';

test.use({ reducedMotion: 'reduce' });

for (const theme of ['dark', 'light'] as const) {
   for (const section of SECTIONS) {
      test(`gallery ${section} ${theme}`, async ({ page }) => {
         await open(page, `/gallery?theme=${theme}`);
         await scrollToSection(page, section);
         await expect(page).toHaveScreenshot(`gallery-${section}-${theme}.png`);
      });
   }
}

test('self-hosted fonts actually load (Geist, Geist Mono)', async ({ page }) => {
   await open(page, '/gallery');
   const status = await page.evaluate(() =>
      [...document.fonts]
         .filter((f) => /Geist/.test(f.family))
         .map((f) => `${f.family.replace(/['"]/g, '')}:${f.status}`)
   );
   expect(status).toContain('Geist Variable:loaded');
   expect(status).toContain('Geist Mono Variable:loaded');
});

test('gallery has no horizontal page overflow', async ({ page }) => {
   await open(page, '/gallery');
   expect(await hasHorizontalOverflow(page)).toBe(false);
   const inner = await page.evaluate(() => {
      const el = document.querySelector('[data-gallery-scroll]') as HTMLElement;
      return el.scrollWidth > el.clientWidth;
   });
   expect(inner).toBe(false);
});

test('gallery loads scrolled to the top (no auto-scroll by widgets)', async ({ page }) => {
   await open(page, '/gallery');
   expect(await page.evaluate(() => (document.querySelector('[data-gallery-scroll]') as HTMLElement).scrollTop)).toBe(0);
});

test('inspector auto mode: inline panel at 1440, drawer dialog at 1280', async ({ page }, info) => {
   await open(page, '/gallery');
   await scrollToSection(page, 'layout');
   await page.getByRole('button', { name: '자동 모드로 열기' }).click();
   if (info.project.name === 'desktop-1440') {
      await expect(page.getByTestId('inspector-auto-frame').locator('aside[data-slot="inspector"]')).toBeVisible();
      await expect(page.getByRole('dialog')).toHaveCount(0);
   } else {
      await expect(page.getByRole('dialog', { name: '자동 인스펙터' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog')).toHaveCount(0);
   }
});
