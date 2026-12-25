import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { hasHorizontalOverflow, open, pinAssets, pinCreative, pinJobs, waitForImages } from './helpers';

test.use({ reducedMotion: 'reduce' });

// All screens are on the real API since M2c. Visual tests pin the API to the M1b demo fixtures so
// screenshots stay deterministic; real persistence is covered by m2b.spec / m2c.spec.
const SCREENS = [
   ['today', '/today'],
   ['radar', '/radar?view=ideas'],
   ['projects', '/projects'],
   ['script', '/projects/rain-city/script'],
   ['storyboard', '/projects/rain-city/storyboard'],
   ['production', '/projects/sky-blue/production'],
   ['library', '/library'],
] as const;
const LIGHT = new Set(['today', 'storyboard', 'library']);

async function pinAll(page: Page) {
   await pinJobs(page);
   await pinAssets(page);
   await pinCreative(page);
}

for (const [name, path] of SCREENS) {
   for (const theme of ['dark', 'light'] as const) {
      if (theme === 'light' && !LIGHT.has(name)) continue;
      test(`screen ${name} ${theme}`, async ({ page }) => {
         await pinAll(page);
         await open(page, `${path}${path.includes("?") ? "&" : "?"}theme=${theme}`);
         await waitForImages(page);
         await page.mouse.move(5, 5);
         expect(await hasHorizontalOverflow(page)).toBe(false);
         await expect(page).toHaveScreenshot(`screen-${name}-${theme}.png`, { mask: [page.locator('video')] });
      });
   }

   test(`axe: ${name} has no serious/critical violations`, async ({ page }) => {
      await pinAll(page);
      await open(page, path);
      await waitForImages(page);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = r.violations
         .filter((v) => v.impact === 'serious' || v.impact === 'critical')
         .map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 4).map((n) => n.target.join(' ')) }));
      expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
   });
}

test('radar: keyboard selects a card; inspector panel at 1440, drawer at 1280 that returns focus on Escape', async ({ page }, info) => {
   await pinAll(page);
   await open(page, '/radar?view=ideas');
   const card = page.getByRole('button', { name: /새벽 시장 사람들의 첫 마디/ });
   await card.focus();
   await page.keyboard.press('Enter');
   if (info.project.name === 'desktop-1440') {
      await expect(page.locator('aside[data-slot="inspector"]').getByRole('heading', { name: '새벽 시장 사람들의 첫 마디' })).toBeVisible();
   } else {
      const dialog = page.getByRole('dialog', { name: '새벽 시장 사람들의 첫 마디' });
      await expect(dialog).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(card).toBeFocused();
   }
});

test('storyboard: a shot can be reordered with the keyboard', async ({ page }) => {
   await pinAll(page);
   await open(page, '/projects/rain-city/storyboard');
   const ids = () => page.locator('[data-slot="shot-card"]').evaluateAll((els) => els.map((e) => e.getAttribute('data-shot-id')));
   expect((await ids()).slice(0, 2)).toEqual(['rc-01', 'rc-02']);
   await page.getByRole('button', { name: 'Shot 01 아래로 이동' }).focus();
   await page.keyboard.press('Enter');
   await expect.poll(async () => (await ids()).slice(0, 2)).toEqual(['rc-02', 'rc-01']);
});

test('pending controls are focusable, explain themselves, and do nothing', async ({ page }) => {
   await pinAll(page);
   await open(page, '/projects/rain-city/script');
   const btn = page.getByRole('button', { name: /훅 변형 만들기/ }).first();
   await btn.focus();
   await expect(btn).toHaveAttribute('aria-disabled', 'true');
   await expect(btn).toHaveAccessibleName('훅 변형 만들기 P1에서 연결 예정');
   await expect(page.getByRole('tooltip')).toContainText('P1에서 연결 예정');
   const before = page.url();
   await page.keyboard.press('Enter');
   expect(page.url()).toBe(before);
});
