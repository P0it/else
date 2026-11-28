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

/** Pin /api/jobs to a fixed payload for deterministic screenshots (the real queue is shared across parallel tests). */
export async function pinJobs(page: Page, jobs: unknown[] = []) {
   // exact pathname predicate (a URL glob proved unreliable and let real queue data leak into a baseline)
   await page.route((url) => url.pathname === '/api/jobs', (route) => route.fulfill({ json: { jobs } }));
}

export const PINNED_JOBS = [
   {
      id: '11111111-0000-4000-8000-000000000001',
      type: 'tools.selftest',
      status: 'succeeded',
      input: {},
      output: { ffmpeg: '9.1', ffprobe: '9.1' },
      error: null,
      progress: 1,
      attempt: 1,
      parentId: null,
      createdAt: '2026-11-28T10:00:00.000Z',
      startedAt: '2026-11-28T10:00:00.100Z',
      finishedAt: '2026-11-28T10:00:01.200Z',
   },
   {
      id: '11111111-0000-4000-8000-000000000002',
      type: 'tools.selftest',
      status: 'failed',
      input: {},
      output: null,
      error: 'ffprobe를 찾을 수 없습니다. 설치: winget install Gyan.FFmpeg',
      progress: null,
      attempt: 2,
      parentId: '11111111-0000-4000-8000-000000000003',
      createdAt: '2026-11-28T09:00:00.000Z',
      startedAt: '2026-11-28T09:00:00.100Z',
      finishedAt: '2026-11-28T09:00:00.400Z',
   },
];

/** Pin /api/assets to the M1b demo fixtures (served thumbnails come from public/demo-media) for deterministic screenshots. */
export async function pinAssets(page: Page) {
   const { ASSETS } = await import('../../src/features/fixtures/assets');
   const dto = ASSETS.map((a) => ({
      id: a.id,
      name: a.name,
      path: `C:\\demo\\${a.name}`,
      hashPrefix: a.hash.padEnd(12, '0'),
      kind: a.kind,
      status: a.status === 'missing' ? 'missing' : 'ok',
      sizeBytes: a.sizeBytes,
      width: a.width,
      height: a.height,
      durationSec: a.durationSec,
      codec: a.codec,
      hasThumb: !!a.thumb,
      tags: a.tags,
      rights: a.rights,
      duplicatePaths: a.duplicateCount ? Array.from({ length: a.duplicateCount - 1 }, (_, i) => `C:\\demo\\copy-${i}-${a.name}`) : [],
      importedAt: `${a.importedAt}T09:00:00.000Z`,
   }));
   const byId = new Map(ASSETS.map((a) => [a.id, a]));
   await page.route((url) => url.pathname === '/api/assets', (route) => route.fulfill({ json: { assets: dto } }));
   await page.route(
      (url) => /^\/api\/assets\/[^/]+\/(thumb|media)$/.test(url.pathname),
      (route) => {
         const [, , , id, what] = new URL(route.request().url()).pathname.split('/');
         const a = byId.get(id);
         const src = what === 'media' ? (a?.src ?? a?.thumb) : a?.thumb;
         return src ? route.fulfill({ path: `public${src}` }) : route.fulfill({ status: 404 });
      }
   );
}
