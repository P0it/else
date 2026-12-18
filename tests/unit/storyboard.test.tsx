import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { project, shot, uuid } from './api-fixtures';
import { ProjectWorkspace } from '@/features/project/ProjectWorkspace';

const PATH = '/projects/:projectId/:stage';
const P = project(1, { title: '비 오는 도시', stage: 'storyboard', brief: { audience: '도시 산책 시청자' } });
const SHOTS = [shot(1, P.id, { durationSec: 6 }), shot(2, P.id, { durationSec: 5 }), shot(3, P.id, { durationSec: 7 })];
const routes = (extra = {}) => ({ ...EMPTY_API, [`GET /api/projects/${P.id}`]: P, [`GET /api/projects/${P.id}/shots`]: { shots: SHOTS }, ...extra });
const order = () => [...document.querySelectorAll('[data-slot="shot-card"]')].map((el) => el.getAttribute('data-shot-id'));

it('moving a shot down sends the new order and updates the board', async () => {
   // stateful fake: the refetch after saving returns the persisted order, like the real server
   let current = SHOTS;
   const calls = fakeApi(
      routes({
         [`GET /api/projects/${P.id}/shots`]: () => ({ body: { shots: current } }),
         [`POST /api/projects/${P.id}/shots/reorder`]: (b: unknown) => {
            current = (b as { ids: string[] }).ids.map((id) => SHOTS.find((s) => s.id === id)!);
            return { body: { shots: current } };
         },
      })
   );
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/storyboard` });
   await screen.findByRole('button', { name: 'Shot 01 아래로 이동' });
   fireEvent.click(screen.getByRole('button', { name: 'Shot 01 아래로 이동' }));
   await waitFor(() => expect(order().slice(0, 2)).toEqual([SHOTS[1].id, SHOTS[0].id]));
   expect(calls.find((c) => c.key.endsWith('/shots/reorder'))?.body).toEqual({ ids: [SHOTS[1].id, SHOTS[0].id, SHOTS[2].id] });
});

it('total duration is computed from the shots', async () => {
   fakeApi(routes());
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/storyboard` });
   expect(await screen.findByText('3샷 · 총 18초')).toBeInTheDocument();
});

it('selecting a production candidate does not approve it; approval needs confirmation', async () => {
   const user = userEvent.setup();
   const s = shot(1, P.id, {
      sourceType: '생성형',
      status: 'imported',
      candidates: [
         { id: uuid(301), assetId: null, provider: 'Kling · 수동', mode: 'manual', prompt: 'p', cost: null, note: '', createdAt: '' },
         { id: uuid(302), assetId: null, provider: 'Runway · 수동', mode: 'manual', prompt: 'p', cost: null, note: '', createdAt: '' },
      ],
   });
   const calls = fakeApi(routes({ [`GET /api/projects/${P.id}/shots`]: { shots: [s] }, [`POST /api/shots/${s.id}/approve`]: { ...s, approvedCandidateId: uuid(302), status: 'approved' } }));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/production` });
   const group = await screen.findByRole('radiogroup', { name: 'Shot 01 후보' });
   await user.click(within(group).getAllByRole('radio')[1]);
   expect(calls.some((c) => c.key.endsWith('/approve'))).toBe(false);
   await user.click(screen.getByRole('button', { name: 'Shot 01 선택한 후보 승인' }));
   const confirm = screen.getByRole('alertdialog', { name: '이 후보를 승인할까요?' });
   await user.click(within(confirm).getByRole('button', { name: '승인' }));
   await waitFor(() => expect(calls.find((c) => c.key === `POST /api/shots/${s.id}/approve`)?.body).toEqual({ candidateId: uuid(302) }));
});

it('brief edits are saved through the API', async () => {
   const calls = fakeApi(routes({ [`PATCH /api/projects/${P.id}`]: (b: unknown) => ({ body: { ...P, ...(b as object) } }) }));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/brief` });
   const audience = await screen.findByLabelText('대상 시청자');
   expect(audience).toHaveValue('도시 산책 시청자');
   fireEvent.change(screen.getByLabelText('무드'), { target: { value: '고요함' } });
   fireEvent.click(screen.getByRole('button', { name: '저장' }));
   await waitFor(() => expect(calls.find((c) => c.key === `PATCH /api/projects/${P.id}`)?.body).toMatchObject({ brief: { audience: '도시 산책 시청자', mood: '고요함' } }));
});

it('edit stage without a saved version starts empty and cannot render or save', async () => {
   fakeApi(routes({ [`GET /api/projects/${P.id}/edits`]: { versions: [] }, [`GET /api/projects/${P.id}/renders`]: { renders: [], jobs: [] } }));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/edit` });
   expect(await screen.findByRole('heading', { name: '클립이 없습니다' })).toBeInTheDocument();
   expect(screen.getByRole('button', { name: '버전 저장' })).toBeDisabled();
   expect(screen.getByRole('button', { name: '저장하고 렌더' })).toBeDisabled();
   expect(screen.getByText('아직 렌더한 결과가 없습니다.')).toBeInTheDocument();
});

it('review stage is still honest about not being connected yet', async () => {
   fakeApi(routes());
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/review` });
   expect(await screen.findByRole('heading', { name: '리뷰는 M3b에서 연결됩니다' })).toBeInTheDocument();
});

it('unknown project shows a not-found state', async () => {
   fakeApi({ ...EMPTY_API, [`GET /api/projects/${uuid(999)}`]: () => ({ status: 404, body: { code: 'NOT_FOUND' } }) });
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${uuid(999)}/brief` });
   expect(await screen.findByRole('heading', { name: '프로젝트를 찾을 수 없습니다' })).toBeInTheDocument();
});
