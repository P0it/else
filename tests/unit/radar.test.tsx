import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { idea } from './api-fixtures';
import { RadarPage } from '@/features/radar/RadarPage';
import type { DailyItem } from '@/lib/scout-api';

const IDEAS = [
   idea(1, { title: '비 오는 새벽 도시', lane: 'trend', why: '대사 없는 산책' }),
   idea(2, { title: '새벽 시장 사람들의 첫 마디', lane: 'original' }),
   idea(3, { title: '네온 골목 색', lane: 'experimental' }),
   idea(4, { title: '안개 숲 루프', lane: 'experimental' }),
];
const IDEAS_VIEW = { path: '/radar', at: '/radar?view=ideas' };
const cards = () => screen.queryAllByRole('button').filter((b) => b.closest('[data-idea-grid]'));

it('an empty radar invites the first idea', async () => {
   renderScreen(<RadarPage />, IDEAS_VIEW);
   expect(await screen.findByRole('heading', { name: '아직 기록한 아이디어가 없습니다' })).toBeInTheDocument();
});

it('lane filter narrows the grid', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/ideas': { ideas: IDEAS } });
   renderScreen(<RadarPage />, IDEAS_VIEW);
   await screen.findByRole('button', { name: /네온 골목 색/ });
   expect(cards()).toHaveLength(4);
   fireEvent.click(screen.getByRole('button', { name: '실험' }));
   expect(cards()).toHaveLength(2);
});

it('a search with no match shows an empty state with reset', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/ideas': { ideas: IDEAS } });
   renderScreen(<RadarPage />, IDEAS_VIEW);
   await screen.findByRole('button', { name: /네온 골목 색/ });
   fireEvent.change(screen.getByRole('textbox', { name: '아이디어 검색' }), { target: { value: 'zzzz' } });
   expect(screen.getByRole('heading', { name: '조건에 맞는 아이디어가 없습니다' })).toBeInTheDocument();
   fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }));
   expect(cards()).toHaveLength(4);
});

it('the inspector shows unknown evidence as unknown and saving sends a PATCH', async () => {
   const calls = fakeApi({
      ...EMPTY_API,
      'GET /api/ideas': { ideas: IDEAS },
      [`PATCH /api/ideas/${IDEAS[1].id}`]: (b: unknown) => ({ body: { ...IDEAS[1], ...(b as object) } }),
   });
   renderScreen(<RadarPage />, IDEAS_VIEW);
   fireEvent.click(await screen.findByRole('button', { name: /새벽 시장 사람들의 첫 마디/ }));
   const panel = screen.getByRole('dialog', { name: '새벽 시장 사람들의 첫 마디' });
   expect(within(panel).getAllByText('알 수 없음').length).toBeGreaterThanOrEqual(3);
   fireEvent.click(within(panel).getByRole('button', { name: '저장' }));
   await waitFor(() => expect(calls.find((c) => c.key === `PATCH /api/ideas/${IDEAS[1].id}`)?.body).toEqual({ status: 'saved' }));
});

it('a new idea is created through the API', async () => {
   const calls = fakeApi({ ...EMPTY_API, 'POST /api/ideas': (b: unknown) => ({ status: 201, body: idea(9, b as object) }) });
   renderScreen(<RadarPage />, IDEAS_VIEW);
   fireEvent.click((await screen.findAllByRole('button', { name: '새 아이디어' }))[0]);
   fireEvent.change(screen.getByRole('textbox', { name: '아이디어 제목' }), { target: { value: '버스 창문 빗방울' } });
   fireEvent.click(screen.getByRole('button', { name: '추가' }));
   await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/ideas')?.body).toMatchObject({ title: '버스 창문 빗방울', lane: 'original' }));
});

const now = new Date().toISOString();
const item = (n: number, over: Partial<DailyItem> = {}): DailyItem => ({
   id: `item-${n}`,
   day: '2026-12-25',
   platform: 'tiktok',
   source: '첫눈',
   origin: 'trend',
   url: `https://www.tiktok.com/@a/video/${7000000000000000000 + n}`,
   title: `영상 ${n}`,
   creator: 'a',
   publishedAt: now,
   metrics: [{ label: '조회수', value: 12000, unit: '회' }],
   observedAt: now,
   provenance: 'monid:sft/free/tiktok/search',
   referenceId: null,
   creatorName: null,
   durationSec: 20,
   thumb: null,
   ...over,
});
const FEED = {
   day: '2026-12-25',
   today: '2026-12-25',
   trends: [
      { id: 't1', rank: 1, topic: '첫눈', traffic: '2000+', pictureUrl: null, news: [{ title: '서울 첫눈', url: 'https://news.example/1', source: '뉴스' }], observedAt: now, provenance: 'google-trends:rss:KR' },
      { id: 't2', rank: 2, topic: '연말 선물', traffic: null, pictureUrl: null, news: [], observedAt: now, provenance: 'google-trends:rss:KR' },
   ],
   items: [
      item(1),
      item(2, { source: '연말 선물' }),
      item(3, { platform: 'youtube', url: 'https://www.youtube.com/watch?v=abcdefghijk', durationSec: 300, origin: 'keyword', source: '철학' }),
      item(4, { title: '조회수 적은 영상', metrics: [{ label: '조회수', value: 120, unit: '회' }] }),
   ],
   days: [{ day: '2026-12-25', count: 4 }],
};
const FEED_API = { ...EMPTY_API, 'GET /api/radar/watch': { watch: [] }, 'GET /api/radar/daily': FEED };

it('the radar opens on the feed, grouped by search term, with topic and platform chips', async () => {
   fakeApi(FEED_API);
   renderScreen(<RadarPage />, { path: '/radar', at: '/radar' });
   const topics = await screen.findByRole('group', { name: '검색어 필터' });
   const platforms = screen.getByRole('group', { name: '플랫폼 필터' });
   expect(screen.getByRole('tab', { name: '피드', selected: true })).toBeInTheDocument();
   expect(screen.queryByRole('tab', { name: '근거' })).toBeNull();
   // one section per search term, saying why the videos are there
   expect(screen.getByRole('region', { name: /^첫눈\s*오늘의 검색어 · Google 검색 2000\+ · 1개/ })).toBeInTheDocument();
   expect(screen.getByRole('region', { name: /^철학\s*내 키워드/ })).toBeInTheDocument();
   expect(screen.getAllByRole('button', { name: /이걸로 만들기/ })).toHaveLength(3);
   // low-reaction videos are hidden until asked for
   expect(screen.queryByText('조회수 적은 영상')).toBeNull();
   fireEvent.click(screen.getByRole('button', { name: '반응 적은 영상 1개 보기' }));
   expect(screen.getAllByRole('button', { name: /이걸로 만들기/ })).toHaveLength(4);
   fireEvent.click(screen.getByRole('button', { name: '반응 적은 영상 숨기기' }));

   fireEvent.click(within(topics).getByRole('button', { name: /^첫눈/ }));
   expect(screen.getAllByRole('button', { name: /이걸로 만들기/ })).toHaveLength(1);
   expect(screen.getByRole('link', { name: /서울 첫눈/ })).toHaveAttribute('href', 'https://news.example/1');
   fireEvent.click(within(topics).getByRole('button', { name: /^전체/ }));
   fireEvent.click(within(platforms).getByRole('button', { name: /^YouTube/ }));
   expect(screen.getAllByRole('button', { name: /이걸로 만들기/ })).toHaveLength(1);
   expect(screen.getByRole('region', { name: /^철학/ })).toBeInTheDocument();
   expect(screen.queryByRole('region', { name: /^첫눈/ })).toBeNull();
});

it('"이걸로 만들기" sends the chosen way of making it', async () => {
   const calls = fakeApi({ ...FEED_API, 'POST /api/radar/daily/items/item-1/make': { status: 201, body: { project: { id: 'p1' }, jobId: 'j1', transcript: true } } });
   renderScreen(<RadarPage />, { path: '/radar', at: '/radar' });
   fireEvent.click((await screen.findAllByRole('button', { name: /^영상 1 —\s*이걸로 만들기$/ }))[0]);
   const dialog = screen.getByRole('dialog', { name: '이걸로 만들기' });
   expect(within(dialog).getByRole('radio', { name: /내가 찍은 영상으로/ })).toHaveAttribute('aria-checked', 'true');
   fireEvent.click(within(dialog).getByRole('radio', { name: /생성형으로/ }));
   fireEvent.click(within(dialog).getByRole('button', { name: '프로젝트 만들기' }));
   await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/radar/daily/items/item-1/make')?.body).toEqual({ mode: 'generate' }));
});

it('an empty feed offers to pull now, with nothing to set up first', async () => {
   fakeApi({ ...FEED_API, 'GET /api/radar/daily': { ...FEED, trends: [], items: [], days: [] } });
   renderScreen(<RadarPage />, { path: '/radar', at: '/radar' });
   expect(await screen.findByRole('heading', { name: '이 날짜에 모은 영상이 없습니다' })).toBeInTheDocument();
   expect(screen.getAllByRole('button', { name: '지금 가져오기' })[0]).toBeEnabled();
});
