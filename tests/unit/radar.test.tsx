import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { idea } from './api-fixtures';
import { RadarPage } from '@/features/radar/RadarPage';

const IDEAS = [
   idea(1, { title: '비 오는 새벽 도시', lane: 'trend', why: '대사 없는 산책' }),
   idea(2, { title: '새벽 시장 사람들의 첫 마디', lane: 'original' }),
   idea(3, { title: '네온 골목 색', lane: 'experimental' }),
   idea(4, { title: '안개 숲 루프', lane: 'experimental' }),
];
const cards = () => screen.queryAllByRole('button').filter((b) => b.closest('[data-idea-grid]'));

it('an empty radar invites the first idea', async () => {
   renderScreen(<RadarPage />);
   expect(await screen.findByRole('heading', { name: '아직 기록한 아이디어가 없습니다' })).toBeInTheDocument();
});

it('lane filter narrows the grid', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/ideas': { ideas: IDEAS } });
   renderScreen(<RadarPage />);
   await screen.findByRole('button', { name: /네온 골목 색/ });
   expect(cards()).toHaveLength(4);
   fireEvent.click(screen.getByRole('button', { name: '실험' }));
   expect(cards()).toHaveLength(2);
});

it('a search with no match shows an empty state with reset', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/ideas': { ideas: IDEAS } });
   renderScreen(<RadarPage />);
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
   renderScreen(<RadarPage />);
   fireEvent.click(await screen.findByRole('button', { name: /새벽 시장 사람들의 첫 마디/ }));
   const panel = screen.getByRole('dialog', { name: '새벽 시장 사람들의 첫 마디' });
   expect(within(panel).getAllByText('알 수 없음').length).toBeGreaterThanOrEqual(3);
   fireEvent.click(within(panel).getByRole('button', { name: '저장' }));
   await waitFor(() => expect(calls.find((c) => c.key === `PATCH /api/ideas/${IDEAS[1].id}`)?.body).toEqual({ status: 'saved' }));
});

it('a new idea is created through the API', async () => {
   const calls = fakeApi({ ...EMPTY_API, 'POST /api/ideas': (b: unknown) => ({ status: 201, body: idea(9, b as object) }) });
   renderScreen(<RadarPage />);
   fireEvent.click((await screen.findAllByRole('button', { name: '새 아이디어' }))[0]);
   fireEvent.change(screen.getByRole('textbox', { name: '아이디어 제목' }), { target: { value: '버스 창문 빗방울' } });
   fireEvent.click(screen.getByRole('button', { name: '추가' }));
   await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/ideas')?.body).toMatchObject({ title: '버스 창문 빗방울', lane: 'original' }));
});
