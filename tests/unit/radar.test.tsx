import { screen, fireEvent, within } from '@testing-library/react';
import { renderScreen } from './render-screen';
import { RadarPage } from '@/features/radar/RadarPage';
import { IDEAS } from '@/features/fixtures';

const cards = () => screen.getAllByRole('button', { pressed: false }).concat(screen.queryAllByRole('button', { pressed: true })).filter((b) => b.closest('[data-idea-grid]'));

it('lane filter narrows the grid to experimental ideas', () => {
   renderScreen(<RadarPage />);
   expect(cards()).toHaveLength(IDEAS.length);
   fireEvent.click(screen.getByRole('button', { name: '실험' }));
   expect(cards()).toHaveLength(IDEAS.filter((i) => i.lane === 'experimental').length);
});

it('a search with no match shows an empty state with reset', () => {
   renderScreen(<RadarPage />);
   fireEvent.change(screen.getByRole('textbox', { name: '아이디어 검색' }), { target: { value: 'zzzz-없음' } });
   expect(screen.getByRole('heading', { name: '조건에 맞는 아이디어가 없습니다' })).toBeInTheDocument();
   fireEvent.click(screen.getByRole('button', { name: '필터 초기화' }));
   expect(cards()).toHaveLength(IDEAS.length);
});

it('selecting an idea opens the inspector with unknown evidence shown as unknown', () => {
   renderScreen(<RadarPage />);
   fireEvent.click(screen.getByRole('button', { name: /새벽 시장 사람들의 첫 마디/ }));
   const panel = screen.getByRole('dialog', { name: '새벽 시장 사람들의 첫 마디' });
   expect(within(panel).getAllByText('알 수 없음').length).toBeGreaterThan(0);
   const save = within(panel).getByRole('button', { name: '저장' });
   expect(save).toHaveAttribute('aria-pressed', 'false');
   fireEvent.click(save);
   expect(within(panel).getByRole('button', { name: '저장' })).toHaveAttribute('aria-pressed', 'true');
});

it('a blank idea can always be created and appears in the grid marked demo', () => {
   renderScreen(<RadarPage />);
   fireEvent.click(screen.getByRole('button', { name: '새 아이디어' }));
   fireEvent.change(screen.getByRole('textbox', { name: '아이디어 제목' }), { target: { value: '버스 창문에 맺힌 빗방울' } });
   fireEvent.click(screen.getByRole('button', { name: '추가' }));
   // the new idea opens in the inspector (modal drawer at narrow widths); close it to inspect the grid
   const drawer = screen.getByRole('dialog', { name: '버스 창문에 맺힌 빗방울' });
   expect(within(drawer).getByLabelText('데모 데이터')).toBeInTheDocument();
   fireEvent.keyDown(drawer, { key: 'Escape' });
   expect(screen.getByRole('button', { name: /버스 창문에 맺힌 빗방울/ })).toBeInTheDocument();
   expect(cards()).toHaveLength(IDEAS.length + 1);
});
