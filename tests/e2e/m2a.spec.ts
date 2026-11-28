import { test, expect } from '@playwright/test';
import path from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { open, pinJobs, PINNED_JOBS } from './helpers';

test.use({ reducedMotion: 'reduce' });
test.describe.configure({ mode: 'serial' });

const MEDIA_ROOT = path.resolve('test-results', 'e2e-env', 'media');

test('settings shows the isolated workspace, the seeded root and real tool status', async ({ page }) => {
   await open(page, '/settings');
   await expect(page.getByText(path.resolve('test-results', 'e2e-env', 'workspace'))).toBeVisible();
   await expect(page.getByRole('list', { name: '허용 폴더 목록' })).toContainText(MEDIA_ROOT);
   await expect(page.getByText(/설치됨 · 9\./).first()).toBeVisible();
});

test('adding a folder that does not exist shows the validation message and changes nothing', async ({ page }) => {
   await open(page, '/settings');
   await page.getByLabel('폴더 추가').fill(path.join(MEDIA_ROOT, '없는-폴더'));
   await page.getByRole('button', { name: '추가', exact: true }).click();
   await expect(page.getByRole('alert')).toHaveText('폴더가 존재하지 않습니다.');
   await expect(page.getByRole('list', { name: '허용 폴더 목록' }).getByRole('listitem')).toHaveCount(1);
});

test('FFmpeg self-test runs as a real job and logs the version', async ({ page }) => {
   await open(page, '/jobs');
   await page.getByRole('button', { name: '자가 진단 실행' }).click();
   const row = page.getByRole('button', { name: /FFmpeg 자가 진단/ }).first();
   await expect(row).toContainText('성공', { timeout: 15000 });
   await row.click();
   const detail = page.locator('[data-slot="inspector"]');
   await expect(detail).toContainText(/ffmpeg version 9\./);
   await expect(detail).toContainText('완료');
});

test('today lists the real job', async ({ page }) => {
   // independent of test order: create a real job through the API first (same-origin header required)
   const r = await page.request.post('/api/jobs', { data: { type: 'tools.selftest' }, headers: { origin: 'http://127.0.0.1:5183' } });
   expect(r.status()).toBe(201);
   await open(page, '/today');
   await expect(page.getByRole('region', { name: '작업' })).toContainText('FFmpeg 자가 진단');
});

for (const p of ['/settings', '/jobs']) {
   test(`axe: ${p}`, async ({ page }) => {
      await open(page, p);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      const blocking = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
      expect(blocking, JSON.stringify(blocking, null, 2)).toEqual([]);
   });

   test(`screen ${p.slice(1)} dark`, async ({ page }) => {
      await pinJobs(page, PINNED_JOBS);
      await page.route((url) => url.pathname === '/api/tools', (route) =>
         route.fulfill({ json: { ffmpeg: { status: 'ok', version: '9.1-full_build', path: 'C:\\tools\\ffmpeg.exe' }, ffprobe: { status: 'missing', hint: 'FFmpeg가 없습니다. 설치: winget install Gyan.FFmpeg' }, claude: { status: 'logged_in', plan: 'max' }, checkedAt: '' } })
      );
      await open(page, `${p}?theme=dark`);
      await page.mouse.move(5, 5);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
      // paths and timestamps differ per machine/run
      await expect(page).toHaveScreenshot(`screen-${p.slice(1)}-dark.png`, { mask: [page.locator('code, .text-mono')] });
   });
}
