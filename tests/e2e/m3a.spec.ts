import { test, expect, type APIRequestContext } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { hasHorizontalOverflow, open } from './helpers';

// Real edit → render flow against the isolated server (scripts/e2e-server.mjs, media/edit/).
test.describe.configure({ mode: 'serial' });
// Playwright requires an object pattern for the fixtures argument even when none are used.
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real render flow runs once'));

const EDIT = path.resolve('test-results', 'e2e-env', 'media', 'edit');
const ORIGIN = { origin: 'http://127.0.0.1:5183' };
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
let projectId = '';
let before: { clip: string; still: string };

async function waitJob(request: APIRequestContext, id: string) {
   for (let i = 0; i < 300; i++) {
      const j = await (await request.get(`/api/jobs/${id}`)).json();
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      await new Promise((r) => setTimeout(r, 200));
   }
   throw new Error('job timeout');
}

test('setup: import edit sources and create a raw-footage project', async ({ request }) => {
   before = { clip: sha(path.join(EDIT, 'neon-alley.mp4')), still: sha(path.join(EDIT, 'neon-still.jpg')) };
   const imp = await request.post('/api/assets/import', { headers: ORIGIN, data: { paths: [path.join(EDIT, 'neon-alley.mp4'), path.join(EDIT, 'neon-still.jpg')] } });
   expect(imp.status()).toBe(201);
   expect((await waitJob(request, (await imp.json()).jobId)).status).toBe('succeeded');
   const assets = (await (await request.get('/api/assets')).json()).assets as { id: string; name: string }[];
   const p = await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 편집 ${Date.now()}`, mode: 'raw' } })).json();
   projectId = p.id;
   for (const name of ['neon-alley.mp4', 'neon-still.jpg']) {
      const a = assets.find((x) => x.name === name)!;
      expect((await request.post(`/api/projects/${projectId}/assets`, { headers: ORIGIN, data: { assetId: a.id } })).status()).toBeLessThan(300);
   }
});

test('trim a clip, add a still, reorder, save v1, render 9:16 and play the MP4', async ({ page }) => {
   await open(page, `/projects/${projectId}/edit`);
   await expect(page.getByText('클립이 없습니다')).toBeVisible();

   await page.getByRole('button', { name: '클립 추가' }).click();
   await page.getByRole('dialog', { name: '클립 추가' }).getByRole('button', { name: 'neon-alley.mp4 추가' }).click();
   await page.getByLabel('시작(초)').first().fill('1');
   await page.getByLabel('끝(초)').first().fill('3');
   await expect(page.getByText('총 2.00초')).toBeVisible();

   await page.getByRole('button', { name: '클립 추가' }).click();
   await page.getByRole('dialog', { name: '클립 추가' }).getByRole('button', { name: 'neon-still.jpg 추가' }).click();
   await page.getByLabel('길이(초)').fill('1.5');
   await page.getByRole('button', { name: '02번 클립 위로' }).click();
   const order = page.getByRole('list', { name: '클립 순서' });
   await expect(order.getByRole('listitem').first()).toContainText('neon-still.jpg');
   await expect(page.getByText('총 3.50초')).toBeVisible();

   // invalid out point blocks saving
   await page.getByLabel('끝(초)').fill('9');
   await expect(page.getByText(/원본 길이\(4\.00초\)를 넘습니다/)).toBeVisible();
   await expect(page.getByRole('button', { name: '버전 저장' })).toBeDisabled();
   await page.getByLabel('끝(초)').fill('3');

   await page.getByRole('button', { name: '버전 저장' }).click();
   await expect(page.getByText('저장됨', { exact: true })).toBeVisible();
   await expect(page.getByRole('combobox', { name: '편집 버전' })).toContainText('v1');

   await page.getByRole('combobox', { name: '화면 비율 · 해상도' }).click();
   await page.getByRole('option', { name: '9:16 · 720p' }).click();
   await page.getByRole('combobox', { name: '비율이 다를 때' }).click();
   await page.getByRole('option', { name: '채우기 (가운데 자르기)' }).click();
   await page.getByRole('button', { name: 'v1 렌더' }).click();

   const results = page.getByRole('list', { name: '렌더 결과' });
   await expect(results.getByRole('listitem')).toHaveCount(1, { timeout: 60000 });
   await expect(results).toContainText('v1 · 9:16 · 720p');
   await expect(results).toContainText('720×1280');
   const meta = await results.locator('video').evaluate(async (v: HTMLVideoElement) => {
      if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      return { duration: Math.round(v.duration * 10) / 10, width: v.videoWidth, height: v.videoHeight };
   });
   expect(meta.width).toBe(720);
   expect(meta.height).toBe(1280);
   expect(Math.abs(meta.duration - 3.5)).toBeLessThan(0.2);

   // originals untouched
   expect(sha(path.join(EDIT, 'neon-alley.mp4'))).toBe(before.clip);
   expect(sha(path.join(EDIT, 'neon-still.jpg'))).toBe(before.still);
});

test('the saved version and render persist across reload; render job recorded', async ({ page }) => {
   await open(page, `/projects/${projectId}/edit`);
   await expect(page.getByRole('list', { name: '클립 순서' }).getByRole('listitem')).toHaveCount(2);
   await expect(page.getByLabel('시작(초)').nth(1)).toHaveValue('1'); // #01 is the still (start fixed at 0)
   await expect(page.getByRole('list', { name: '렌더 결과' }).getByRole('listitem')).toHaveCount(1);
   await page.setViewportSize({ width: 1280, height: 800 });
   expect(await hasHorizontalOverflow(page)).toBe(false);
   await open(page, '/jobs');
   await expect(page.getByRole('button', { name: /편집 렌더/ }).first()).toContainText('성공');
});

test('axe: edit stage with clips and a render', async ({ page }) => {
   await open(page, `/projects/${projectId}/edit`);
   await expect(page.getByRole('list', { name: '렌더 결과' })).toBeVisible();
   const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
   const blocking = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
   expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
});
