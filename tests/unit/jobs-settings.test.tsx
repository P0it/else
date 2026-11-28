import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { JobsPage } from '@/features/jobs/JobsPage';
import { TodayPage } from '@/features/today/TodayPage';
import { setApiFetch } from '@/lib/api';

const failedJob = {
   id: 'aaaaaaaa-0000-0000-0000-000000000001',
   type: 'tools.selftest',
   status: 'failed',
   input: {},
   output: null,
   error: 'ffmpeg를 찾을 수 없습니다',
   progress: null,
   attempt: 1,
   parentId: null,
   createdAt: '2026-11-28T10:00:00.000Z',
   startedAt: '2026-11-28T10:00:00.100Z',
   finishedAt: '2026-11-28T10:00:00.200Z',
};

describe('Settings', () => {
   it('shows the server validation message when adding an invalid folder', async () => {
      const calls = fakeApi({ ...EMPTY_API, 'POST /api/settings/roots': () => ({ status: 400, body: { code: 'NOT_FOUND', message: 'x' } }) });
      renderScreen(<SettingsPage />);
      fireEvent.change(await screen.findByLabelText('폴더 추가'), { target: { value: 'D:\\없는폴더' } });
      fireEvent.click(screen.getByRole('button', { name: '추가' }));
      expect(await screen.findByRole('alert')).toHaveTextContent('폴더가 존재하지 않습니다.');
      expect(calls.find((c) => c.key === 'POST /api/settings/roots')?.body).toEqual({ path: 'D:\\없는폴더' });
   });

   it('shows tool status and never invents a version', async () => {
      fakeApi({ ...EMPTY_API, 'GET /api/tools': { ffmpeg: { status: 'ok', version: '9.1' }, ffprobe: { status: 'missing', hint: '설치: winget install Gyan.FFmpeg' }, claude: { status: 'logged_in', plan: 'max' }, checkedAt: '' } });
      renderScreen(<SettingsPage />);
      expect(await screen.findByText('설치됨 · 9.1')).toBeInTheDocument();
      expect(screen.getByText('없음')).toBeInTheDocument();
      expect(screen.getByText('공식 구독 인증됨 · max')).toBeInTheDocument();
   });

   it('explains how to start the server when the API is unreachable', async () => {
      setApiFetch(async () => {
         throw new TypeError('Failed to fetch');
      });
      renderScreen(<SettingsPage />);
      expect((await screen.findAllByText('로컬 서버에 연결할 수 없습니다')).length).toBeGreaterThan(0);
   });
});

describe('Jobs', () => {
   it('shows an honest empty state', async () => {
      renderScreen(<JobsPage />);
      expect(await screen.findByRole('heading', { name: '아직 실행된 작업이 없습니다' })).toBeInTheDocument();
   });

   it('a failed job shows its error and can be retried', async () => {
      const calls = fakeApi({
         ...EMPTY_API,
         'GET /api/jobs': { jobs: [failedJob] },
         [`GET /api/jobs/${failedJob.id}`]: { ...failedJob, events: [{ id: 1, at: failedJob.createdAt, level: 'error', message: 'ffmpeg를 찾을 수 없습니다' }] },
         [`POST /api/jobs/${failedJob.id}/retry`]: () => ({ status: 201, body: { ...failedJob, id: 'bbbbbbbb-0000-0000-0000-000000000002', status: 'queued', attempt: 2, parentId: failedJob.id, events: [] } }),
      });
      renderScreen(<JobsPage />);
      fireEvent.click(await screen.findByRole('button', { name: /FFmpeg 자가 진단/ }));
      const panel = await screen.findByRole('dialog', { name: '작업 상세' });
      expect((await within(panel).findAllByText('ffmpeg를 찾을 수 없습니다')).length).toBeGreaterThan(0);
      fireEvent.click(within(panel).getByRole('button', { name: '다시 시도' }));
      await waitFor(() => expect(calls.some((c) => c.key === `POST /api/jobs/${failedJob.id}/retry`)).toBe(true));
   });
});

describe('Today', () => {
   it('lists real recent jobs from the API', async () => {
      fakeApi({ ...EMPTY_API, 'GET /api/jobs': { jobs: [failedJob] } });
      renderScreen(<TodayPage />);
      const jobs = screen.getByRole('region', { name: '작업' });
      expect(await within(jobs).findByText('FFmpeg 자가 진단')).toBeInTheDocument();
   });
});
