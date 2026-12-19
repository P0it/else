import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryProvider, makeQueryClient } from '@/app/query';
import { EditPreview, previewSignature } from '@/features/project/stages/EditPreview';
import type { PreviewRequest } from '@/lib/api';
import { fakeApi } from './fake-api';
import { uuid } from './api-fixtures';

const PID = uuid(1);
const KEY = 'a'.repeat(24);
const req = (over: Partial<PreviewRequest> = {}): PreviewRequest => ({
   clips: [{ id: 'c1', assetId: uuid(2), inSec: 0, outSec: 2 }],
   captions: [{ id: 's1', startSec: 0, endSec: 1, text: '자막' }],
   audio: [],
   mix: { originalGainDb: 0, ducking: true },
   aspect: '16:9',
   fit: 'contain',
   burnCaptions: true,
   loudness: 'platform',
   ...over,
});
const job = (status: string, over = {}) => ({ id: uuid(9), type: 'edit.preview', status, progress: null, error: null, createdAt: '2026-12-19T00:00:00Z', events: [], ...over });

function mount(request: PreviewRequest, blocked: string | null = null) {
   const client = makeQueryClient();
   client.setDefaultOptions({ queries: { retry: false } });
   const ui = (r: PreviewRequest, b: string | null) => (
      <QueryProvider client={client}>
         <EditPreview projectId={PID} request={r} blocked={b} />
      </QueryProvider>
   );
   const view = render(ui(request, blocked));
   return { rerender: (r: PreviewRequest, b: string | null = null) => view.rerender(ui(r, b)) };
}

describe('previewSignature', () => {
   it('ignores client ids, and captions when they are not burned', () => {
      expect(previewSignature(req())).toBe(previewSignature(req({ clips: [{ id: 'other', assetId: uuid(2), inSec: 0, outSec: 2 }] })));
      expect(previewSignature(req())).not.toBe(previewSignature(req({ clips: [{ id: 'c1', assetId: uuid(2), inSec: 0, outSec: 1.5 }] })));
      expect(previewSignature(req({ burnCaptions: false }))).toBe(previewSignature(req({ burnCaptions: false, captions: [] })));
   });
});

describe('EditPreview', () => {
   it('starts a preview of the current edit, follows the job and plays the result; marks it stale when the edit changes', async () => {
      let polls = 0;
      const calls = fakeApi({
         [`POST /api/projects/${PID}/preview`]: () => ({ status: 201, body: { key: KEY, ready: false, jobId: uuid(9) } }),
         [`GET /api/jobs/${uuid(9)}`]: () => ({ body: ++polls < 2 ? job('running', { progress: 0.5 }) : job('succeeded') }),
      });
      const { rerender } = mount(req());
      await userEvent.click(screen.getByRole('button', { name: '미리보기 만들기' }));
      const video = await screen.findByLabelText('편집 미리보기 재생', {}, { timeout: 4000 });
      expect(video.getAttribute('src')).toBe(`/api/projects/${PID}/preview/${KEY}/media`);
      expect(calls.find((c) => c.key === `POST /api/projects/${PID}/preview`)?.body).toMatchObject({ aspect: '16:9', burnCaptions: true, loudness: 'platform' });
      expect(screen.queryByText(/편집이 바뀌었습니다/)).toBeNull();

      rerender(req({ clips: [{ id: 'c1', assetId: uuid(2), inSec: 0, outSec: 1 }] }));
      expect(screen.getByRole('status')).toHaveTextContent('편집이 바뀌었습니다');
      expect(screen.getByRole('button', { name: '다시 만들기' })).toBeEnabled();
   });

   it('plays a cached preview right away and shows server validation errors', async () => {
      fakeApi({ [`POST /api/projects/${PID}/preview`]: { key: KEY, ready: true } });
      mount(req({ aspect: '9:16' }));
      expect(screen.getByText(/360×640 저해상도/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: '미리보기 만들기' }));
      expect(await screen.findByLabelText('편집 미리보기 재생')).toBeInTheDocument();
   });

   it('reports a failed start, and is disabled while the edit has problems', async () => {
      fakeApi({ [`POST /api/projects/${PID}/preview`]: () => ({ status: 400, body: { code: 'INVALID_CLIPS', message: '1번 클립: 끝 지점이 원본 길이를 넘습니다' } }) });
      const { rerender } = mount(req());
      await userEvent.click(screen.getByRole('button', { name: '미리보기 만들기' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('1번 클립');
      rerender(req(), '빨간 표시를 먼저 고치세요');
      expect(screen.getByRole('button', { name: '미리보기 만들기' })).toBeDisabled();
   });
});
