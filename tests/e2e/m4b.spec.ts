import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { open } from './helpers';

// M4b reference scout against the isolated server: demo runner + demo social data (ELSE_AGENT_FAKE=1), no network.
test.describe.configure({ mode: 'serial' });
// eslint-disable-next-line no-empty-pattern
test.beforeEach(({}, info) => test.skip(info.project.name !== 'desktop-1440', 'scout flow runs once'));

const ORIGIN = { origin: 'http://127.0.0.1:5183' };

test('run the scout, link a found video to an idea, and see it as that idea’s source', async ({ page, request }) => {
   const title = `e2e 산책 ${Date.now()}`;
   await request.post('/api/ideas', { headers: ORIGIN, data: { title, lane: 'original' } });
   await open(page, '/radar');
   await page.getByRole('tab', { name: '레퍼런스' }).click();

   await page.getByLabel('주제').fill('새벽 산책 브이로그');
   await page.getByRole('button', { name: '스카우트 실행' }).click();
   const card = page.getByRole('article', { name: /\[데모\] 새벽 산책 브이로그/ });
   await expect(card).toBeVisible({ timeout: 15000 });
   await expect(card.getByText('37,602회')).toBeVisible();
   await expect(card.getByText('알 수 없음')).toBeVisible(); // comments were not observed
   await expect(card.getByText('분석 (추정)')).toBeVisible();
   await expect(card.getByText('[데모] 저도 새벽에 걸으면 생각이 정리돼요')).toBeVisible();
   await expect(card.getByText('좋아요 59')).toBeVisible();
   await expect(page.getByText(/마지막 실행 — 기록 3개/)).toBeVisible();

   const axe = await new AxeBuilder({ page }).include('main').analyze();
   expect(axe.violations).toEqual([]);

   await card.getByRole('combobox', { name: '연결할 아이디어' }).click();
   await page.getByRole('option', { name: title }).click();
   await card.getByRole('button', { name: '아이디어에 연결' }).click();
   await expect(card).toBeHidden(); // left the "새로 찾음" list
   await page.getByRole('button', { name: /^보관/ }).click();
   await expect(page.getByRole('article', { name: /\[데모\] 새벽 산책 브이로그/ }).getByText(`보관됨 — ${title}의 출처`)).toBeVisible();

   await page.getByRole('tab', { name: '근거' }).click();
   await expect(page.getByRole('cell', { name: 'YouTube · [데모] 새벽 산책 브이로그' })).toBeVisible();
});
