import { useState } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryProvider, makeQueryClient } from '@/app/query';
import { CutsPanel } from '@/features/project/stages/CutsPanel';
import type { EditState } from '@/features/project/edit-model';
import type { Asset, EditVersion, Job } from '@/lib/api';
import { fakeApi } from './fake-api';
import { uuid } from './api-fixtures';

const PID = uuid(1);
const V = uuid(2);
const SRC = uuid(3);
const base = {
   id: V,
   projectId: PID,
   number: 1,
   label: 'v1',
   parentId: null,
   note: null,
   createdAt: '2026-12-19T00:00:00Z',
   clips: [{ id: 'c1', assetId: SRC, inSec: 0, outSec: 10 }],
   captions: [{ id: 'k1', startSec: 6, endSec: 7, text: '마지막 말' }],
   audio: [],
   mix: { originalGainDb: 0, ducking: true },
} as unknown as EditVersion;
const job = (type: string, output: unknown, over: Partial<Job> = {}) =>
   ({ id: uuid(type === 'edit.silence' ? 7 : 8), type, status: 'succeeded', progress: 1, error: null, input: { projectId: PID, editVersionId: V }, output, createdAt: '2026-12-19T00:00:00Z', ...over }) as unknown as Job;
const silenceJob = job('edit.silence', { editVersionId: V, noiseDb: -35, minSec: 0.8, totalSec: 10, silences: [{ startSec: 2, endSec: 4 }, { startSec: 8.5, endSec: 10 }] });
const transcript = job('edit.transcribe', {
   editVersionId: V,
   captions: [
      { id: 't1', startSec: 0, endSec: 2, text: '첫 테이크 실수' },
      { id: 't2', startSec: 4, endSec: 8.5, text: '다시 갑니다' },
   ],
});
const assets = new Map([[SRC, { id: SRC, kind: 'video' } as Asset]]);

function Harness({ jobs = [silenceJob], transcriptions = [transcript], unsaved = false, onState }: { jobs?: Job[]; transcriptions?: Job[]; unsaved?: boolean; onState?: (s: EditState) => void }) {
   const [state, setState] = useState<EditState>({ clips: base.clips, captions: base.captions, audio: base.audio });
   const dirty = JSON.stringify(state.clips) !== JSON.stringify(base.clips) || JSON.stringify(state.captions) !== JSON.stringify(base.captions);
   return (
      <CutsPanel
         projectId={PID}
         base={unsaved ? undefined : base}
         dirty={dirty}
         state={state}
         onChange={(s) => {
            setState(s);
            onState?.(s);
         }}
         assetsById={assets}
         silenceJobs={jobs}
         transcriptions={transcriptions}
      />
   );
}
const mount = (props: Parameters<typeof Harness>[0] = {}) => {
   const client = makeQueryClient();
   client.setDefaultOptions({ queries: { retry: false } });
   return render(
      <QueryProvider client={client}>
         <Harness {...props} />
      </QueryProvider>
   );
};

describe('CutsPanel', () => {
   it('lists silences (checked) and transcript lines (unchecked) by time, applies the chosen cuts and reverts them', async () => {
      const states: EditState[] = [];
      mount({ onState: (s) => states.push(s) });
      const list = screen.getByRole('list', { name: '컷 후보' });
      const boxes = screen.getAllByRole('checkbox');
      expect(list).toHaveTextContent('00:00.00–00:02.00첫 테이크 실수');
      expect(list).toHaveTextContent('00:02.15–00:03.85정적 2.0초');
      expect(list).toHaveTextContent('00:08.65–00:10.00정적 1.5초');
      expect(boxes.map((b) => b.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false', 'true']);
      expect(screen.getByText(/선택 2개 · 3.05초 줄어듭니다 \(10.00초 → 6.95초\)/)).toBeInTheDocument();

      await userEvent.click(screen.getByLabelText(/첫 테이크 실수/));
      expect(screen.getByText(/선택 3개 · 5.05초 줄어듭니다/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: '선택한 컷 적용' }));

      // cuts 0–2 (line), 2.15–3.85 and 8.65–10 (silences) leave 2–2.15 and 3.85–8.65 of the source
      expect(states[0].clips.map((c) => [c.inSec, c.outSec])).toEqual([
         [2, 2.15],
         [3.85, 8.65],
      ]);
      expect(states[0].captions.map((c) => [c.startSec, c.endSec])).toEqual([[2.3, 3.3]]);
      expect(screen.getByRole('status')).toHaveTextContent('컷 3개를 적용해 5.05초 줄었습니다');

      await userEvent.click(screen.getByRole('button', { name: '되돌리기' }));
      expect(states[1].clips).toEqual(base.clips);
      expect(screen.getByRole('list', { name: '컷 후보' })).toBeInTheDocument();
   });

   it('asks to save first, and starts a silence search for the saved version', async () => {
      const { unmount } = mount({ unsaved: true, jobs: [], transcriptions: [] });
      expect(screen.getByRole('button', { name: '정적 찾기' })).toBeDisabled();
      expect(screen.getByText('편집 버전을 먼저 저장하세요')).toBeInTheDocument();
      unmount();

      const calls = fakeApi({ [`POST /api/projects/${PID}/silence`]: () => ({ status: 201, body: { jobId: uuid(9) } }) });
      mount({ jobs: [], transcriptions: [] });
      expect(screen.queryByRole('list', { name: '컷 후보' })).toBeNull();
      await userEvent.click(screen.getByRole('button', { name: '정적 찾기' }));
      expect(calls.find((c) => c.key === `POST /api/projects/${PID}/silence`)?.body).toEqual({ editVersionId: V, minSec: 0.8 });
   });

   it('shows a failed search and ignores proposals for other versions', () => {
      mount({ jobs: [job('edit.silence', null, { status: 'failed', error: '소리가 있는 클립이나 내레이션이 없어 정적을 찾을 수 없습니다' })], transcriptions: [job('edit.transcribe', { editVersionId: uuid(99), captions: [{ id: 'x', startSec: 0, endSec: 1, text: '다른 버전' }] })] });
      expect(screen.getByRole('alert')).toHaveTextContent('정적을 찾을 수 없습니다');
      expect(screen.queryByText('다른 버전')).toBeNull();
   });
});
