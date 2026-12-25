import { test, expect } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// Real import flow against the isolated server + temp media root (scripts/e2e-server.mjs).
// Runs in one project only: both viewport projects share one server and would race on the same files.
test.describe.configure({ mode: 'serial' });
// Playwright requires an object pattern for the fixtures argument even when none are used.
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'real import flow runs once'));

const TRIP = path.resolve('test-results', 'e2e-env', 'media', 'trip');
const CLIP = /clip-(rain-city|copy)\.mp4/;
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');

test('import from an approved folder: one asset per content, duplicate counted, real thumbnails', async ({ page }) => {
   await open(page, '/library');
   await page.getByRole('button', { name: '폴더에서 가져오기' }).first().click();
   const dialog = page.getByRole('dialog', { name: '가져오기' });
   await dialog.getByRole('list', { name: '폴더 내용' }).getByRole('button').first().click(); // the media root
   await dialog.getByRole('button', { name: 'trip' }).click();
   await dialog.getByRole('button', { name: '이 폴더의 미디어 모두 선택' }).click();
   await expect(dialog.getByText('3개 선택')).toBeVisible();
   await dialog.getByRole('button', { name: '가져오기', exact: true }).click();

   // clip-copy.mp4 and clip-rain-city.mp4 are byte-identical: whichever is processed first becomes the asset, the other a duplicate location
   const clip = page.getByRole('button', { name: CLIP });
   await expect(clip).toHaveCount(1, { timeout: 20000 });
   await expect(page.getByRole('button', { name: /rain-city\.jpg/ })).toBeVisible();
   await expect(clip).toContainText('중복 1');
   // thumbnail actually decoded from the workspace cache
   const ok = await clip.locator('img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
   expect(ok).toBe(true);
});

test('video preview streams the original with real metadata', async ({ page }) => {
   await open(page, '/library');
   await page.getByRole('button', { name: CLIP }).click();
   const video = page.locator('[data-slot="inspector"] video');
   const meta = await video.evaluate(async (v: HTMLVideoElement) => {
      if (v.readyState < 1) await new Promise((r) => v.addEventListener('loadedmetadata', r, { once: true }));
      return { duration: Math.round(v.duration), width: v.videoWidth };
   });
   expect(meta).toEqual({ duration: 4, width: 640 });
   await expect(page.locator('[data-slot="inspector"]')).toContainText('640×360');
});

test('removing from the library keeps the original byte-for-byte', async ({ page }) => {
   const file = path.join(TRIP, 'rain-city.jpg');
   const before = sha(file);
   await open(page, '/library');
   await page.getByRole('button', { name: /rain-city\.jpg/ }).click();
   await page.locator('[data-slot="inspector"]').getByRole('button', { name: '라이브러리에서 제거' }).click();
   await page.getByRole('alertdialog').getByRole('button', { name: '제거' }).click();
   await expect(page.getByRole('button', { name: /rain-city\.jpg/ })).toHaveCount(0);
   expect(existsSync(file)).toBe(true);
   expect(sha(file)).toBe(before);
});

test('the import is recorded as a real job with a summary', async ({ page, request }) => {
   // Other specs import too (in parallel workers), and new rows can appear while this runs: find this spec's job
   // (2 imported + 1 duplicate) by its result, then open rows until the inspector shows that job's id.
   const jobs = (await (await request.get('/api/jobs?limit=100')).json()).jobs as { id: string; type: string; output: { imported?: number; duplicates?: number } | null }[];
   const target = jobs.find((j) => j.type === 'assets.import' && j.output?.imported === 2 && j.output?.duplicates === 1);
   expect(target).toBeTruthy();
   await open(page, '/jobs');
   const rows = page.getByRole('button', { name: /에셋 가져오기/ });
   const inspector = page.locator('[data-slot="inspector"]');
   let found = false;
   for (let i = 0; i < (await rows.count()) && !found; i++) {
      await rows.nth(i).click();
      found = await inspector
         .getByText(target!.id.slice(0, 8))
         .waitFor({ timeout: 1000 })
         .then(() => true, () => false);
   }
   expect(found).toBe(true);
   await expect(inspector).toContainText('성공');
   await expect(inspector).toContainText(/요약: 가져옴 2, 중복 1/);
});

test('axe: library with real assets', async ({ page }) => {
   await open(page, '/library');
   const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
   const blocking = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
   expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
});
