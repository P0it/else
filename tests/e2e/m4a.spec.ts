import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// M4a director agent flow against the isolated server, which uses the deterministic demo runner (ELSE_AGENT_FAKE=1).
test.describe.configure({ mode: 'serial' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'agent flow runs once'));

const ORIGIN = { origin: 'http://127.0.0.1:5183' };

test('request an AI draft, review it, apply one shot and the script; nothing changes before applying', async ({ page, request }) => {
   const p = await (await request.post('/api/projects', { headers: ORIGIN, data: { title: `e2e 디렉터 ${Date.now()}`, mode: 'idea' } })).json();
   await open(page, `/projects/${p.id}/script`);

   await page.getByRole('button', { name: 'AI 초안 요청' }).click();
   const review = page.getByRole('region', { name: 'AI 디렉터 제안 검토' });
   await expect(review).toBeVisible({ timeout: 15000 });
   await expect(review.getByText('촬영 장소의 실제 이름')).toBeVisible();
   await expect(page.getByRole('button', { name: 'AI 초안 요청' })).toBeDisabled();
   expect((await (await request.get(`/api/projects/${p.id}/shots`)).json()).shots).toHaveLength(0);

   const axe = await new AxeBuilder({ page }).include('main').analyze();
   expect(axe.violations).toEqual([]);

   await review.getByRole('checkbox', { name: /샷 1 .* 반영/ }).click(); // keep only shot 2
   await review.getByRole('button', { name: '선택 항목 반영' }).click();
   await expect(review).toBeHidden();

   const shots = (await (await request.get(`/api/projects/${p.id}/shots`)).json()).shots as { title: string }[];
   expect(shots.map((s) => s.title)).toEqual(['[데모] 전경 B-roll']);
   await expect(page.getByLabel('스크립트 내용')).toHaveValue(/\[데모\]/);
   await expect(page.getByRole('button', { name: 'AI 초안 요청' })).toBeEnabled();
});
