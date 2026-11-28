// Exports approval screenshots to docs/screenshots/m1a/ (requires `pnpm dev` running on 127.0.0.1:5173).
// Viewport captures at 1440x900 and 1280x800 for each theme, plus tall full-section captures of the gallery.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:5173';
const OUT = 'docs/screenshots/m1a';
const SECTIONS = ['brand', 'font', 'color', 'type', 'primitives', 'layout', 'patterns'];
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch();

async function ready(page, path) {
   await page.goto(BASE + path, { waitUntil: 'networkidle' });
   await page.waitForFunction(() => document.fonts.status === 'loaded');
   await page.mouse.move(5, 895);
}

for (const [w, h] of [
   [1440, 900],
   [1280, 800],
]) {
   for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      await ready(page, `/today?theme=${theme}`);
      await page.screenshot({ path: `${OUT}/shell-today-${theme}-${w}x${h}.png` });
      await page.keyboard.press('Control+b');
      await page.waitForTimeout(300);
      await page.screenshot({ path: `${OUT}/shell-collapsed-${theme}-${w}x${h}.png` });
      await page.keyboard.press('Control+b');
      await ready(page, `/gallery?theme=${theme}`);
      await page.screenshot({ path: `${OUT}/gallery-${theme}-${w}x${h}.png` });
      await ctx.close();
   }
}

// Full-section captures (tall viewport so sections are not clipped by the scroll container).
for (const theme of ['dark', 'light']) {
   const ctx = await browser.newContext({ viewport: { width: 1440, height: 6000 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
   const page = await ctx.newPage();
   await ready(page, `/gallery?theme=${theme}`);
   for (const id of SECTIONS) await page.locator('#' + id).screenshot({ path: `${OUT}/section-${id}-${theme}.png` });
   await ctx.close();
}

await browser.close();
console.log(`exported to ${OUT}`);
