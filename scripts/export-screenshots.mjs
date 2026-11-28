// Exports approval screenshots (default docs/screenshots/m1b; pass a folder to override). Requires `pnpm dev` on 127.0.0.1:5173.
// Shell + gallery + M1b screens at 1440x900 and 1280x800 in both themes, plus tall full-section gallery captures.
import { chromium } from '@playwright/test';
import { mkdirSync } from 'node:fs';

const BASE = 'http://127.0.0.1:5173';
const OUT = process.argv[2] ?? 'docs/screenshots/m1b';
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

// M1b screens at both viewports (dark + light).
const SCREENS = [
   ['today', '/today'],
   ['radar', '/radar'],
   ['projects', '/projects'],
   ['brief', '/projects/rain-city/brief'],
   ['script', '/projects/rain-city/script'],
   ['storyboard', '/projects/rain-city/storyboard'],
   ['production', '/projects/sky-blue/production'],
   ['edit-deferred', '/projects/rain-city/edit'],
   ['library', '/library'],
];
for (const [w, h] of [
   [1440, 900],
   [1280, 800],
]) {
   for (const theme of ['dark', 'light']) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
      const page = await ctx.newPage();
      for (const [name, path] of SCREENS) {
         await ready(page, `${path}?theme=${theme}`);
         await page.evaluate(async () => {
            for (const i of document.images) i.loading = 'eager';
            await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
         });
         await page.screenshot({ path: `${OUT}/screen-${name}-${theme}-${w}x${h}.png` });
      }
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
