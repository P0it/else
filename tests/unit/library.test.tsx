import { screen, fireEvent, within } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { LibraryPage } from '@/features/library/LibraryPage';
import { ASSETS } from '@/features/fixtures';

const gridCards = () => screen.queryAllByRole('button').filter((b) => b.closest('[data-asset-grid]') && b.hasAttribute('aria-pressed'));

it('search narrows the grid to mp4 clips', async () => {
   renderScreen(<LibraryPage />);
   expect(gridCards()).toHaveLength(ASSETS.length);
   fireEvent.change(screen.getByRole('textbox', { name: '에셋 검색' }), { target: { value: '.mp4' } });
   expect(gridCards()).toHaveLength(ASSETS.filter((a) => a.name.includes('.mp4')).length);
});

it('a missing file shows an explicit missing state with a pending relink, never a broken image', () => {
   renderScreen(<LibraryPage />);
   fireEvent.click(screen.getByRole('button', { name: /interview-market-01\.mov/ }));
   const panel = screen.getByRole('dialog', { name: 'interview-market-01.mov' });
   expect(within(panel).getByText('원본 파일을 찾을 수 없습니다')).toBeInTheDocument();
   expect(within(panel).getByRole('button', { name: /다시 연결/ })).toHaveAttribute('aria-disabled', 'true');
   expect(within(panel).queryByRole('img', { name: 'interview-market-01.mov' })).toBeNull();
});

it('a video asset previews with a real video element', () => {
   renderScreen(<LibraryPage />);
   fireEvent.click(screen.getByRole('button', { name: /clip-rain-city\.mp4/ }));
   const panel = screen.getByRole('dialog', { name: 'clip-rain-city.mp4' });
   const video = panel.querySelector('video')!;
   expect(video).not.toBeNull();
   expect(video.getAttribute('src')).toBe('/demo-media/clip-rain-city.mp4');
});

it('list view shows a table and grid view returns', () => {
   renderScreen(<LibraryPage />);
   fireEvent.click(screen.getByRole('button', { name: '목록 보기' }));
   expect(screen.getByRole('table')).toBeInTheDocument();
   fireEvent.click(screen.getByRole('button', { name: '격자 보기' }));
   expect(screen.queryByRole('table')).toBeNull();
});

it('no results show an empty state with reset', () => {
   renderScreen(<LibraryPage />);
   fireEvent.change(screen.getByRole('textbox', { name: '에셋 검색' }), { target: { value: 'zzz' } });
   expect(screen.getByRole('heading', { name: '조건에 맞는 에셋이 없습니다' })).toBeInTheDocument();
   fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }));
   expect(gridCards()).toHaveLength(ASSETS.length);
});
