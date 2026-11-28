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
         // 'demo-<name>' ids are covers/candidates of pinned creative fixtures → public/demo-media/<name>.jpg
         if (id.startsWith('demo-')) return route.fulfill({ path: `public/demo-media/${id.slice(5)}.jpg` });
         const a = byId.get(id);
         const src = what === 'media' ? (a?.src ?? a?.thumb) : a?.thumb;
         return src ? route.fulfill({ path: `public${src}` }) : route.fulfill({ status: 404 });
      }
   );
}

const demoId = (thumb?: string) => (thumb ? `demo-${thumb.split('/').pop()!.replace('.jpg', '')}` : null);

/**
 * Pin ideas / projects / scripts / shots to the M1b demo fixtures (as API DTOs) for deterministic screenshots.
 * Reorder is answered statefully so keyboard reordering can be exercised without touching the real server.
 */
export async function pinCreative(page: Page) {
   const f = await import('../../src/features/fixtures');
   const { SCRIPTS } = await import('../../src/features/fixtures/scripts');
   const T = '2026-11-27T09:00:00.000Z';
   const ideas = f.IDEAS.map((i) => ({
      id: i.id,
      title: i.title,
      lane: i.lane,
      medium: i.medium,
      status: i.status,
      pinned: i.pinned,
      why: i.whyInteresting,
      signal: i.signal ?? null,
      audienceHypothesis: i.audienceHypothesis ?? null,
      commercialEvidence: i.commercialEvidence ?? null,
      originality: i.originality,
      alternatives: i.alternatives,
      tags: i.tags,
      coverAssetId: demoId(i.thumb),
      projectId: null,
      sources: i.sources.map((s) => ({ id: s.id, title: s.title, url: s.url, observedAt: s.observedAt, provenance: s.provenance, metric: s.metric ? { label: s.metric.label, value: s.metric.value ?? null, unit: s.metric.unit ?? null, denominator: s.metric.denominator ?? null } : null })),
      createdAt: T,
      updatedAt: T,
   }));
   const shotsOf = (projectId: string) =>
      f.shotsFor(projectId).map((s, i) => ({
         id: s.id,
         projectId,
         position: i,
         title: s.title,
         purpose: s.purpose,
         durationSec: s.durationSec,
         framing: s.framing,
         motion: s.motion,
         lighting: s.lighting,
         audio: s.audio,
         sourceType: s.sourceType,
         references: s.references,
         prompt: s.prompt,
         status: s.status,
         approvedCandidateId: s.approvedCandidateId ?? null,
         candidates: (s.candidates.length ? s.candidates : s.thumb ? [{ id: `${s.id}-take`, provider: '촬영본', mode: 'manual' as const, thumb: s.thumb, prompt: s.prompt }] : []).map((c) => ({
            id: c.id,
            assetId: demoId(c.thumb),
            provider: c.provider,
            mode: c.mode,
            prompt: c.prompt,
            cost: null,
            note: c.note ?? '',
            createdAt: T,
         })),
         updatedAt: T,
      }));
   const projects = f.PROJECTS.map((p) => ({
      id: p.id,
      title: p.title,
      mode: p.mode,
      stage: p.stage,
      format: p.format,
      language: p.language,
      nextStep: p.nextStep,
      brief: p.brief,
      hooks: SCRIPTS[p.id]?.hooks ?? [],
      coverAssetId: demoId(p.thumb),
      ideaId: null,
      assets: [],
      shotCount: f.shotsFor(p.id).length,
      createdAt: T,
      updatedAt: `${p.updatedAt}T09:00:00.000Z`,
   }));
   const shotState = new Map(projects.map((p) => [p.id, shotsOf(p.id)]));
   const json = (route: import('@playwright/test').Route, body: unknown) => route.fulfill({ json: body });

   await page.route((u) => u.pathname === '/api/ideas', (r) => json(r, { ideas }));
   await page.route((u) => u.pathname === '/api/projects', (r) => json(r, { projects }));
   await page.route(
      (u) => /^\/api\/projects\/[^/]+(\/(shots|scripts)(\/reorder)?)?$/.test(u.pathname),
      (route) => {
         const parts = new URL(route.request().url()).pathname.split('/');
         const id = parts[3];
         const p = projects.find((x) => x.id === id);
         if (!p) return route.fulfill({ status: 404, json: { code: 'NOT_FOUND' } });
         if (parts[4] === 'shots' && parts[5] === 'reorder') {
            const ids = (route.request().postDataJSON() as { ids: string[] }).ids;
            const cur = shotState.get(id)!;
            shotState.set(id, ids.map((sid) => cur.find((s) => s.id === sid)!));
            return json(route, { shots: shotState.get(id) });
         }
         if (parts[4] === 'shots') return json(route, { shots: shotState.get(id) });
         if (parts[4] === 'scripts')
            return json(route, {
               versions: [...(SCRIPTS[id]?.versions ?? [])].reverse().map((v, i, all) => ({ id: `${id}-${v.id}`, projectId: id, parentId: null, number: all.length - i, label: v.label, text: v.text, note: v.note, approved: v.approved, createdAt: T })),
            });
         return json(route, p);
      }
   );
}
