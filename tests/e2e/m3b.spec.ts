import { test, expect, type APIRequestContext } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { hasHorizontalOverflow, open } from './helpers';

// Real review → approval → export flow against the isolated server (scripts/e2e-server.mjs).
test.describe.configure({ mode: 'serial' });
// Playwright requires an object pattern for the fixtures argument even when none are used.
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real review flow runs once'));

const ENV = path.resolve('test-results', 'e2e-env');
const EDIT = path.join(ENV, 'media', 'edit');
const ORIGIN = { origin: 'http://127.0.0.1:5183' };
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
let projectId = '';
let assetId = '';
let renderFile = '';

async function waitJob(request: APIRequestContext, id: string) {
   for (let i = 0; i < 300; i++) {
      const j = await (await request.get(`/api/jobs/${id}`)).json();
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      await new Promise((r) => setTimeout(r, 200));
   }
   throw new Error('job timeout');
}

test('setup: a project with one rendered edit version', async ({ request }) => {
   // same bytes as the m3a spec may already have imported: a duplicate import is fine, the asset is found by name
   const imp = await request.post('/api/assets/import', { headers: ORIGIN, data: { paths: [path.join(EDIT, 'neon-alley.mp4')] } });
   expect((await waitJob(request, (await imp.json()).jobId)).status).toBe('succeeded');
   assetId = ((await (await request.get('/api/assets')).json()).assets as { id: string; name: string }[]).find((a) => a.name === 'neon-alley.mp4')!.id;
   projectId = (await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 리뷰 ${Date.now()}`, mode: 'raw' } })).json()).id;
   const v = await (await request.post(`/api/projects/${projectId}/edits`, { headers: ORIGIN, data: { clips: [{ id: 'c1', assetId, inSec: 0, outSec: 2 }] } })).json();
   const r = await (await request.post(`/api/projects/${projectId}/renders`, { headers: ORIGIN, data: { editVersionId: v.id, preset: '16:9-720', fit: 'contain' } })).json();
   expect((await waitJob(request, r.jobId)).status).toBe('succeeded');
   renderFile = path.join(ENV, 'workspace', 'renders', (await (await request.get(`/api/projects/${projectId}/renders`)).json()).renders[0].file);
});

test('header export leads to review; note at the playhead; approval needs every check; export writes a verified copy', async ({ page }) => {
   await open(page, `/projects/${projectId}/brief`);
   await page.getByRole('link', { name: '내보내기' }).click();
   await expect(page).toHaveURL(new RegExp(`/projects/${projectId}/review$`));
   await expect(page.getByText('승인한 렌더만 내보낼 수 있습니다.')).toBeVisible();

   // note at 1.00 s
   const video = page.getByRole('region', { name: '리뷰' }).locator('video');
   await video.evaluate(async (v: HTMLVideoElement) => {
      if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      v.currentTime = 1;
      await new Promise((r) => v.addEventListener('seeked', r, { once: true }));
   });
   await page.getByLabel('현재 재생 위치에 메모').fill('색이 조금 탁하다');
   await page.getByRole('button', { name: '메모 추가' }).click();
   await expect(page.getByRole('list', { name: '메모 목록' })).toContainText('색이 조금 탁하다');
   await expect(page.getByRole('button', { name: '00:01.00 위치로 이동' })).toBeVisible();

   // approval
   const approve = page.getByRole('button', { name: '이 렌더 승인' });
   for (const name of ['화질·소리', '인물 일관성', '권리', '사실·의미']) await page.getByRole('checkbox', { name: new RegExp(name) }).click();
   await expect(approve).toBeDisabled();
   await page.getByRole('checkbox', { name: /고지/ }).click();
   await approve.click();
   await expect(page.getByText(/승인$/).first()).toBeVisible();

   // export to the workspace exports folder
   await page.getByRole('button', { name: 'MP4 + 매니페스트 내보내기' }).click();
   const exported = page.getByRole('list', { name: '내보낸 파일' });
   await expect(exported.getByRole('listitem')).toHaveCount(1, { timeout: 30000 });
   const folder = (await exported.getByRole('listitem').locator('span').nth(1).textContent())!.trim();
   const file = (await exported.getByRole('listitem').locator('span').first().textContent())!.trim();
   expect(path.dirname(folder)).toBe(path.join(ENV, 'workspace', 'exports'));
   expect(sha(path.join(folder, file))).toBe(sha(renderFile));
   expect(existsSync(path.join(folder, 'manifest.json'))).toBe(true);
   const manifest = JSON.parse(readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
   expect(manifest.approval.checklist).toEqual({ quality: true, identity: true, rights: true, facts: true, disclosure: true });
   expect(manifest.editVersion.clips[0].source.name).toBe('neon-alley.mp4');
});

test('a new edit version after approval asks for reapproval; layout and a11y hold', async ({ page, request }) => {
   await request.post(`/api/projects/${projectId}/edits`, { headers: ORIGIN, data: { clips: [{ id: 'c1', assetId, inSec: 0.5, outSec: 2 }] } });
   await open(page, `/projects/${projectId}/review`);
   await expect(page.getByText(/이 승인은 v1에만 해당합니다/)).toBeVisible();
   await expect(page.getByRole('list', { name: '메모 목록' })).toContainText('색이 조금 탁하다'); // notes persisted

   const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
   const blocking = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
   expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
   await page.setViewportSize({ width: 1280, height: 800 });
   expect(await hasHorizontalOverflow(page)).toBe(false);
});
