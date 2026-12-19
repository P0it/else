import { test, expect, type APIRequestContext } from '@playwright/test';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// Edit preview (M3e): a low-resolution render of the unsaved edit through the real FFmpeg graph.
test.describe.configure({ mode: 'serial' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real render flow runs once'));

const EDIT = path.resolve('test-results', 'e2e-env', 'media', 'edit');
const ORIGIN = { origin: 'http://127.0.0.1:5183' };
let projectId = '';

async function waitJob(request: APIRequestContext, id: string) {
   for (let i = 0; i < 300; i++) {
      const j = await (await request.get(`/api/jobs/${id}`)).json();
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      await new Promise((r) => setTimeout(r, 200));
   }
   throw new Error('job timeout');
}

test('setup: project with a saved one-clip edit', async ({ request }) => {
   const imp = await request.post('/api/assets/import', { headers: ORIGIN, data: { paths: [path.join(EDIT, 'neon-alley.mp4')] } });
   expect((await waitJob(request, (await imp.json()).jobId)).status).toBe('succeeded');
   const asset = ((await (await request.get('/api/assets')).json()).assets as { id: string; name: string }[]).find((a) => a.name === 'neon-alley.mp4')!;
   projectId = (await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 미리보기 ${Date.now()}`, mode: 'raw' } })).json()).id;
   const v = await request.post(`/api/projects/${projectId}/edits`, { headers: ORIGIN, data: { clips: [{ id: 'c1', assetId: asset.id, inSec: 0, outSec: 3 }] } });
   expect(v.status()).toBe(201);
});

test('preview an unsaved caption edit, play it, see it go stale after a trim; nothing is saved or rendered', async ({ page, request }) => {
   await open(page, `/projects/${projectId}/edit`);
   const captions = page.getByRole('region', { name: '자막' });
   await captions.getByRole('button', { name: '자막 추가' }).click();
   await captions.getByLabel('내용').fill('미리보기 자막');
   await expect(page.getByText('저장하지 않은 변경 있음')).toBeVisible();

   const preview = page.getByRole('region', { name: '편집 미리보기' });
   await preview.getByRole('button', { name: '미리보기 만들기' }).click();
   const video = preview.getByLabel('편집 미리보기 재생');
   await expect(video).toBeVisible({ timeout: 60000 });
   await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState >= 1 && Math.round(v.duration))).toBe(3);
   await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBe(640);

   await page.getByLabel('끝(초)').fill('2');
   await expect(preview.getByRole('status')).toHaveText(/편집이 바뀌었습니다/);

   const axe = await new AxeBuilder({ page }).include('[aria-label="편집 미리보기"]').withTags(['wcag2a', 'wcag2aa']).analyze();
   expect(axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

   expect((await (await request.get(`/api/projects/${projectId}/edits`)).json()).versions).toHaveLength(1);
   expect((await (await request.get(`/api/projects/${projectId}/renders`)).json()).renders).toEqual([]);
});
