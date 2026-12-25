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
   await page.getByRole('tab', { name: '담은 영상' }).click();

   await page.getByLabel('주제', { exact: true }).fill('새벽 산책 브이로그');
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

   // the idea now lists the video as its source (the old "근거" tab was folded into the inspector)
   await page.getByRole('tab', { name: '아이디어' }).click();
   await page.getByRole('button', { name: new RegExp(title) }).click();
   await expect(page.locator('[data-slot="inspector"]').getByText('YouTube · [데모] 새벽 산책 브이로그')).toBeVisible();
});

test('daily radar: add a keyword and an account, pull today, keep a video in the inbox', async ({ page }) => {
   await open(page, '/radar');
   await page.getByRole('button', { name: /^관심사/ }).click();
   await page.getByLabel('관심 키워드 (최대 8개)').fill('오늘 철학');
   await page.getByLabel('관심 키워드 (최대 8개)').press('Enter');
   await expect(page.getByRole('list', { name: '관심 키워드 (최대 8개) 목록' }).getByText('오늘 철학')).toBeVisible();
   await page.getByLabel('지켜볼 Instagram 계정 (최대 10개)').fill('@demo_ig');
   await page.getByLabel('지켜볼 Instagram 계정 (최대 10개)').press('Enter');
   await expect(page.getByRole('dialog').getByText('@demo_ig')).toBeVisible();
   await page.keyboard.press('Escape');

   await page.getByRole('button', { name: '지금 가져오기' }).first().click();
   await expect(page.getByText(/마지막 가져오기 — 새 항목 4개/)).toBeVisible({ timeout: 15000 });
   // only what my keyword and account found (today's topics are in the feed too), one section per search term
   await page.getByRole('group', { name: '검색어 필터' }).getByRole('button', { name: /^내 관심사/ }).click();
   const mine = page.getByRole('region', { name: /^오늘 철학 내 키워드/ });
   await expect(mine).toBeVisible();
   await expect(page.getByRole('region', { name: /^@demo_ig 지켜보는 계정/ })).toBeVisible();
   for (const name of ['TikTok', 'YouTube', 'Instagram', 'X']) await expect(page.getByRole('group', { name: '플랫폼 필터' }).getByRole('button', { name: new RegExp(`^${name}`) })).toBeVisible();
   await expect(page.getByText('[데모] 오래된 영상')).toHaveCount(0);
   await expect(mine.getByRole('list', { name: /X 글$/ }).getByRole('button', { name: /받은편지함에 담기/ })).toHaveCount(0);
   // feed look: local thumbnails load; X shows as a post with name, handle and reactions
   const thumb = mine.getByRole('list', { name: /세로 영상$/ }).locator('img').first();
   await expect(thumb).toBeVisible();
   expect(await thumb.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
   const post = page.getByRole('article', { name: '데모 계정의 글' });
   await expect(post.getByText('@demo_x')).toBeVisible();
   await expect(post.getByLabel('리포스트')).toBeVisible();

   const axe = await new AxeBuilder({ page }).include('main').analyze();
   expect(axe.violations).toEqual([]);

   const tiktok = mine.getByRole('list', { name: /세로 영상$/ });
   await tiktok.getByRole('button', { name: /받은편지함에 담기/ }).click();
   await expect(tiktok.getByText('받은편지함에 있음')).toBeVisible();
   await page.getByRole('tab', { name: '담은 영상' }).click();
   const card = page.getByRole('article', { name: /오늘 철학 틱톡/ });
   await expect(card).toBeVisible();
   await expect(card.getByText('아직 분석하지 않았습니다', { exact: false })).toBeVisible();
   await card.getByRole('button', { name: '분석하기' }).click();
   await expect(card.getByText('[데모] 담은 영상 신호')).toBeVisible({ timeout: 15000 });
   await expect(card.getByRole('button', { name: '분석하기' })).toHaveCount(0);
});

test('the radar opens on today\'s topics; "이걸로 만들기" makes a project with the video as its template', async ({ page, request }) => {
   await open(page, '/radar');
   // the app pulled today's demo topics at start, with nothing typed or watched
   const filters = page.getByRole('group', { name: '검색어 필터' });
   await expect(filters.getByRole('button', { name: /\[데모\] 오늘 첫눈/ })).toBeVisible({ timeout: 15000 });
   await filters.getByRole('button', { name: /\[데모\] 오늘 첫눈/ }).click();
   await expect(page.getByRole('link', { name: /\[데모\] 서울에 첫눈/ })).toBeVisible();
   const tiktok = page.getByRole('region', { name: /^\[데모\] 오늘 첫눈/ }).getByRole('list', { name: /세로 영상$/ });
   await expect(tiktok.getByText('[데모] [데모] 오늘 첫눈 틱톡', { exact: true })).toBeVisible();

   // the feed scrolls inside its panel; nothing in it stretches the page (screen-reader text stays anchored to its card)
   expect(await page.evaluate(() => document.scrollingElement!.scrollHeight)).toBeLessThanOrEqual(page.viewportSize()!.height);
   const axeFeed = await new AxeBuilder({ page }).include('main').analyze();
   expect(axeFeed.violations).toEqual([]);

   await tiktok.getByRole('button', { name: /이걸로 만들기/ }).click();
   const dialog = page.getByRole('dialog', { name: '이걸로 만들기' });
   await expect(dialog.getByRole('radio', { name: /내가 찍은 영상으로/ })).toHaveAttribute('aria-checked', 'true');
   const axe = await new AxeBuilder({ page }).include('[role="dialog"]').analyze();
   expect(axe.violations).toEqual([]);
   await dialog.getByRole('button', { name: '프로젝트 만들기' }).click();

   await expect(page).toHaveURL(/\/projects\/[0-9a-f-]+\/script$/);
   await expect(page.getByRole('region', { name: 'AI 디렉터 제안 검토' })).toBeVisible({ timeout: 15000 });
   const id = page.url().match(/projects\/([0-9a-f-]+)\//)![1];
   const project = await (await request.get(`/api/projects/${id}`)).json();
   expect(project).toMatchObject({ mode: 'raw', stage: 'edit', brief: { format: '세로 9:16 숏폼' } });
   expect(project.brief.reference).toContain('https://www.tiktok.com/@demo_today/video/');
   expect(project.brief.reference).toContain('직접 찍은 영상');
});
