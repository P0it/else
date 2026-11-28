import type { Page } from '@playwright/test';

export const SECTIONS = ['brand', 'font', 'color', 'type', 'primitives', 'layout', 'patterns'] as const;

/** Navigate and wait until fonts are actually loaded (not just 'ready' with fallbacks). */
export async function open(page: Page, path: string) {
   await page.goto(path, { waitUntil: 'networkidle' });
   await page.waitForFunction(() => document.fonts.status === 'loaded');
   await page.evaluate(async () => {
      await document.fonts.load("16px 'Geist Variable'", 'else');
      await document.fonts.load("16px 'Pretendard Variable'", '가나다');
   });
}

/** Scroll the gallery's own scroll container so the section starts at the top of the viewport. */
export async function scrollToSection(page: Page, id: string) {
   await page.evaluate((sid) => {
      const el = document.getElementById(sid)!;
      const scroller = document.querySelector('[data-gallery-scroll]') as HTMLElement;
      scroller.scrollTop = el.offsetTop - scroller.offsetTop;
   }, id);
   await page.waitForTimeout(50);
}

export async function hasHorizontalOverflow(page: Page) {
   return page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
}

/** Wait until every <img> on the page has finished loading (lazy thumbnails). */
export async function waitForImages(page: Page) {
   await page.evaluate(async () => {
      const imgs = [...document.images];
      imgs.forEach((i) => (i.loading = 'eager'));
      await Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r))))));
   });
}
