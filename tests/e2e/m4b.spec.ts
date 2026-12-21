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

test('daily radar: add a keyword and an account, pull today, keep a video in the inbox', async ({ page }) => {
   await open(page, '/radar');
   await page.getByRole('tab', { name: '데일리' }).click();
   await page.getByLabel('관심 키워드 (최대 8개)').fill('오늘 철학');
   await page.getByLabel('관심 키워드 (최대 8개)').press('Enter');
   await expect(page.getByRole('list', { name: '관심 키워드 (최대 8개) 목록' }).getByText('오늘 철학')).toBeVisible();
   await page.getByLabel('지켜볼 Instagram 계정 (최대 10개)').fill('@demo_ig');
   await page.getByLabel('지켜볼 Instagram 계정 (최대 10개)').press('Enter');
   await expect(page.getByText('@demo_ig')).toBeVisible();

   await page.getByRole('button', { name: '지금 가져오기' }).click();
   await expect(page.getByText(/마지막 가져오기 — 새 항목 4개/)).toBeVisible({ timeout: 15000 });
   for (const name of ['TikTok', 'YouTube', 'Instagram', 'X']) await expect(page.getByRole('region', { name: new RegExp(`^${name}`) })).toBeVisible();
   await expect(page.getByText('[데모] 오래된 영상')).toHaveCount(0);
   await expect(page.getByRole('region', { name: /^X/ }).getByRole('button', { name: /받은편지함에 담기/ })).toHaveCount(0);
   // feed look: local thumbnails load; X shows as a post with name, handle and reactions
   const thumb = page.getByRole('region', { name: /^TikTok/ }).locator('img').first();
   await expect(thumb).toBeVisible();
   expect(await thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
   const post = page.getByRole('article', { name: '데모 계정의 글' });
   await expect(post.getByText('@demo_x')).toBeVisible();
   await expect(post.getByLabel('리포스트')).toBeVisible();

   const axe = await new AxeBuilder({ page }).include('main').analyze();
   expect(axe.violations).toEqual([]);

   const tiktok = page.getByRole('region', { name: /^TikTok/ });
   await tiktok.getByRole('button', { name: /받은편지함에 담기/ }).click();
   await expect(tiktok.getByText('받은편지함에 있음')).toBeVisible();
   await page.getByRole('tab', { name: '레퍼런스' }).click();
   const card = page.getByRole('article', { name: /오늘 철학 틱톡/ });
   await expect(card).toBeVisible();
   await expect(card.getByText('아직 분석하지 않았습니다', { exact: false })).toBeVisible();
   await card.getByRole('button', { name: '분석하기' }).click();
   await expect(card.getByText('[데모] 담은 영상 신호')).toBeVisible({ timeout: 15000 });
   await expect(card.getByRole('button', { name: '분석하기' })).toHaveCount(0);
});
