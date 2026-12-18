import { test, expect, type APIRequestContext } from '@playwright/test';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// Captions + loudness flow against the isolated server. The e2e workspace has no speech model, so recognition
// shows as unavailable; manual captions and SRT import are exercised end to end, including a burned-in render.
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
   projectId = (await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 자막 ${Date.now()}`, mode: 'raw' } })).json()).id;
   const v = await request.post(`/api/projects/${projectId}/edits`, { headers: ORIGIN, data: { clips: [{ id: 'c1', assetId: asset.id, inSec: 0, outSec: 3 }] } });
   expect(v.status()).toBe(201);
});

test('add and import captions, save them as v2, render with captions burned in and loudness leveled', async ({ page }) => {
   await open(page, `/projects/${projectId}/edit`);
   const panel = page.getByRole('region', { name: '자막' });
   await expect(panel.getByRole('heading', { name: '자막 0개' })).toBeVisible();
   await expect(panel.getByText(/음성 인식 모델이 없습니다/)).toBeVisible();
   await expect(panel.getByRole('button', { name: '음성으로 자막 만들기' })).toBeDisabled();
   await expect(page.getByLabel('자막을 화면에 입히기 (자막 없음)')).toBeDisabled();

   // a typed caption must have text before saving
   await panel.getByRole('button', { name: '자막 추가' }).click();
   await expect(panel.getByText('01번 자막: 자막 내용을 입력하세요')).toBeVisible();
   await expect(page.getByRole('button', { name: '버전 저장' })).toBeDisabled();
   await panel.getByLabel('내용').fill('새벽 네 시');
   await expect(page.getByRole('button', { name: '버전 저장' })).toBeEnabled();

   // SRT import replaces the list; cues past the 3 s edit are clipped or dropped
   await panel.getByLabel('SRT 파일').setInputFiles({
      name: 'rain.srt',
      mimeType: 'text/plain',
      buffer: Buffer.from('1\n00:00:00,200 --> 00:00:01,400\n도시에 비가 내린다\n\n2\n00:00:01,600 --> 00:00:04,000\n막차는 비어 있다\n\n3\n00:00:05,000 --> 00:00:06,000\n밖\n', 'utf8'),
   });
   await expect(panel.getByText('rain.srt에서 자막 2개를 불러왔습니다. 저장하면 새 버전에 들어갑니다.')).toBeVisible();
   await expect(panel.getByRole('heading', { name: '자막 2개' })).toBeVisible();
   await expect(panel.getByLabel('끝').nth(1)).toHaveValue('3');

   await page.getByRole('button', { name: '버전 저장' }).click();
   await expect(page.getByText('저장됨', { exact: true })).toBeVisible();
   await expect(page.getByRole('combobox', { name: '편집 버전' })).toContainText('v2 · 클립 1개 · 자막 2개');

   const results = await new AxeBuilder({ page }).include('main').analyze();
   expect(results.violations.map((v) => v.id)).toEqual([]);

   await expect(page.getByLabel('자막을 화면에 입히기')).toBeChecked();
   await expect(page.getByLabel('음량 맞추기 (-14 LUFS)')).toBeChecked();
   await page.getByRole('combobox', { name: '화면 비율 · 해상도' }).click();
   await page.getByRole('option', { name: '16:9 · 720p' }).click();
   await page.getByRole('button', { name: 'v2 렌더' }).click();
   const list = page.getByRole('list', { name: '렌더 결과' });
   await expect(list.getByRole('listitem')).toHaveCount(1, { timeout: 90000 });
   await expect(list).toContainText('자막 입힘 · 음량 -14 LUFS');
});
