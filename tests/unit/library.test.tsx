import { screen, fireEvent, within, waitFor } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { fakeApi, EMPTY_API } from './fake-api';
import { LibraryPage } from '@/features/library/LibraryPage';
import type { Asset } from '@/lib/api';

const ROOT = 'C:\\Users\\me\\Videos';
const asset = (over: Partial<Asset>): Asset => ({
   id: '00000000-0000-4000-8000-000000000001',
   name: 'clip.mp4',
   path: `${ROOT}\\trip\\clip.mp4`,
   hashPrefix: 'abcdef012345',
   kind: 'video',
   status: 'ok',
   sizeBytes: 12019,
   width: 640,
   height: 360,
   durationSec: 4,
   codec: 'h264',
   hasThumb: true,
   tags: [],
   rights: '',
   duplicatePaths: [],
   importedAt: '2026-11-28T10:00:00.000Z',
   ...over,
});

it('empty library offers import', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/assets': { assets: [] } });
   renderScreen(<LibraryPage />);
   expect(await screen.findByRole('heading', { name: '아직 가져온 에셋이 없습니다' })).toBeInTheDocument();
});

it('import dialog browses approved roots and imports the selected files', async () => {
   const calls = fakeApi({
      ...EMPTY_API,
      'GET /api/assets': { assets: [] },
      'GET /api/fs/list': (() => {
         let n = 0;
         return () =>
            n++ === 0
               ? { body: { path: null, parent: null, entries: [{ name: ROOT, path: ROOT, kind: 'dir' }] } }
               : { body: { path: ROOT, parent: null, entries: [{ name: 'a.mp4', path: `${ROOT}\\a.mp4`, kind: 'file', mediaKind: 'video', size: 2048 }, { name: 'b.jpg', path: `${ROOT}\\b.jpg`, kind: 'file', mediaKind: 'image', size: 1024 }] } };
      })(),
      'POST /api/assets/import': () => ({ status: 201, body: { jobId: 'j1', accepted: 2, rejected: [] } }),
   });
   renderScreen(<LibraryPage />);
   fireEvent.click((await screen.findAllByRole('button', { name: '가져오기' }))[0]);
   const dialog = await screen.findByRole('dialog', { name: '가져오기' });
   fireEvent.click(await within(dialog).findByRole('button', { name: ROOT }));
   fireEvent.click(await within(dialog).findByRole('button', { name: '이 폴더의 미디어 모두 선택' }));
   expect(within(dialog).getByText('2개 선택')).toBeInTheDocument();
   fireEvent.click(within(dialog).getByRole('button', { name: '가져오기' }));
   await waitFor(() => expect(calls.find((c) => c.key === 'POST /api/assets/import')?.body).toEqual({ paths: [`${ROOT}\\a.mp4`, `${ROOT}\\b.jpg`] }));
});

it('a missing original shows relink, and a content mismatch is explained', async () => {
   fakeApi({
      ...EMPTY_API,
      'GET /api/assets': { assets: [asset({ status: 'missing' })] },
      'POST /api/assets/00000000-0000-4000-8000-000000000001/relink': () => ({ status: 409, body: { code: 'HASH_MISMATCH', message: 'x' } }),
   });
   renderScreen(<LibraryPage />);
   fireEvent.click(await screen.findByRole('button', { name: /clip\.mp4/ }));
   const panel = await screen.findByRole('dialog', { name: 'clip.mp4' });
   expect(within(panel).getByText('원본 파일을 찾을 수 없습니다')).toBeInTheDocument();
   fireEvent.change(within(panel).getByLabelText('새 경로'), { target: { value: `${ROOT}\\other.mp4` } });
   fireEvent.click(within(panel).getByRole('button', { name: /다시 연결/ }));
   expect(await within(panel).findByText(/원래 파일과 내용이 다릅니다/)).toBeInTheDocument();
});

it('removing from the library asks for confirmation and says the original is kept', async () => {
   const calls = fakeApi({
      ...EMPTY_API,
      'GET /api/assets': { assets: [asset({})] },
      'DELETE /api/assets/00000000-0000-4000-8000-000000000001': { ok: true, originalKept: `${ROOT}\\trip\\clip.mp4` },
   });
   renderScreen(<LibraryPage />);
   fireEvent.click(await screen.findByRole('button', { name: /clip\.mp4/ }));
   const panel = await screen.findByRole('dialog', { name: 'clip.mp4' });
   fireEvent.click(within(panel).getByRole('button', { name: '라이브러리에서 제거' }));
   const confirm = await screen.findByRole('alertdialog', { name: '라이브러리에서 제거할까요?' });
   expect(confirm).toHaveTextContent('원본 파일');
   expect(confirm).toHaveTextContent('삭제하지 않습니다');
   fireEvent.click(within(confirm).getByRole('button', { name: '제거' }));
   await waitFor(() => expect(calls.some((c) => c.key === 'DELETE /api/assets/00000000-0000-4000-8000-000000000001')).toBe(true));
});

it('filters by status', async () => {
   fakeApi({ ...EMPTY_API, 'GET /api/assets': { assets: [asset({}), asset({ id: '00000000-0000-4000-8000-000000000002', name: 'gone.mov', path: `${ROOT}\\gone.mov`, status: 'missing' })] } });
   renderScreen(<LibraryPage />);
   expect(await screen.findByRole('button', { name: /gone\.mov/ })).toBeInTheDocument();
   fireEvent.change(screen.getByRole('textbox', { name: '에셋 검색' }), { target: { value: 'gone' } });
   expect(screen.queryByRole('button', { name: /clip\.mp4/ })).toBeNull();
});
