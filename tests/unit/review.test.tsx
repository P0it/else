import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { project, uuid } from './api-fixtures';
import { ProjectWorkspace } from '@/features/project/ProjectWorkspace';
import { timecode } from '@/features/project/stages/ReviewStage';
import type { Render } from '@/lib/api';

const PATH = '/projects/:projectId/:stage';
const P = project(1, { title: '비 오는 도시', stage: 'review' });
const render = (n: number, over: Partial<Render> = {}): Render => ({
   id: uuid(100 + n),
   projectId: P.id,
   editVersionId: uuid(200 + n),
   editVersionLabel: `v${n}`,
   jobId: null,
   preset: '16:9-720',
   fit: 'contain',
   file: `${n}.mp4`,
   width: 1280,
   height: 720,
   durationSec: 5.5,
   sizeBytes: 300_000,
   createdAt: '2026-12-18T05:00:00Z',
   approvedAt: null,
   approval: null,
   needsReapproval: false,
   captionsBurned: false,
   loudness: 'off',
   ...over,
});
const routes = (renders: Render[], extra = {}) => ({
   ...EMPTY_API,
   [`GET /api/projects/${P.id}`]: P,
   [`GET /api/projects/${P.id}/renders`]: { renders, jobs: [] },
   [`GET /api/projects/${P.id}/exports`]: { exports: [], jobs: [], targets: [{ id: 'workspace', label: '작업 폴더 exports', path: 'C:\\ws\\exports' }] },
   ...Object.fromEntries(renders.map((r) => [`GET /api/renders/${r.id}/notes`, { notes: [] }])),
   ...extra,
});

it('formats note timecodes', () => {
   expect(timecode(0)).toBe('00:00.00');
   expect(timecode(65.5)).toBe('01:05.50');
});

it('without renders, review explains where renders come from', async () => {
   fakeApi(routes([]));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/review` });
   expect(await screen.findByRole('heading', { name: '리뷰할 렌더가 없습니다' })).toBeInTheDocument();
});

it('approval needs every checklist item and sends the checklist; export waits for approval', async () => {
   const user = userEvent.setup();
   const r = render(1);
   const calls = fakeApi(routes([r], { [`POST /api/renders/${r.id}/approve`]: () => ({ body: { ...r, approvedAt: '2026-12-18T06:00:00Z' } }) }));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/review` });
   const approve = await screen.findByRole('button', { name: '이 렌더 승인' });
   expect(screen.getByText('승인한 렌더만 내보낼 수 있습니다.')).toBeInTheDocument();
   for (const name of ['화질·소리', '인물 일관성', '권리', '사실·의미']) await user.click(screen.getByRole('checkbox', { name: new RegExp(name) }));
   expect(approve).toBeDisabled();
   await user.click(screen.getByRole('checkbox', { name: /고지/ }));
   expect(approve).toBeEnabled();
   await user.click(approve);
   await waitFor(() =>
      expect(calls.find((c) => c.key === `POST /api/renders/${r.id}/approve`)?.body).toEqual({
         checklist: { quality: true, identity: true, rights: true, facts: true, disclosure: true },
         note: '',
      })
   );
});

it('an approval on an older edit version asks for reapproval; approved renders can be exported', async () => {
   const r = render(1, { approvedAt: '2026-12-18T06:00:00Z', approval: { checklist: { quality: true, identity: true, rights: true, facts: true, disclosure: true }, note: '' }, needsReapproval: true });
   fakeApi(routes([r]));
   renderScreen(<ProjectWorkspace />, { path: PATH, at: `/projects/${P.id}/review` });
   expect(await screen.findByText(/이 승인은 v1에만 해당합니다/)).toBeInTheDocument();
   expect(screen.getAllByText('재승인 필요').length).toBeGreaterThan(0);
   expect(screen.getByRole('button', { name: 'MP4 + 매니페스트 내보내기' })).toBeEnabled();
});
