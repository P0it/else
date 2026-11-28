import { render, screen, fireEvent } from '@testing-library/react';
import { TooltipProvider } from '@/ui/tooltip';
import { PendingAction } from '@/patterns/PendingAction';
import { MediaThumb } from '@/patterns/MediaThumb';
import { EvidenceRow } from '@/patterns/EvidenceRow';
import { ShotCard } from '@/patterns/ShotCard';
import { MediaCard } from '@/patterns/MediaCard';
import { SHOTS } from '@/features/fixtures/shots';

const wrap = (ui: React.ReactNode) => render(<TooltipProvider>{ui}</TooltipProvider>);

it('PendingAction is disabled and explains which milestone connects it', () => {
   wrap(<PendingAction label="가져오기" milestone="M2" />);
   const btn = screen.getByRole('button', { name: /가져오기/ });
   expect(btn).toHaveAttribute('aria-disabled', 'true');
   // reason is part of the accessible name (always announced); the tooltip adds the same text as description only while open
   expect(btn).toHaveAccessibleName('가져오기 M2에서 연결 예정');
   expect(btn).not.toHaveAttribute('aria-describedby');
});

it('MediaThumb renders explicit missing state instead of an image', () => {
   render(<MediaThumb ratio="16/9" alt="원본 클립" status="missing" src="/demo-media/rain-city.jpg" />);
   expect(screen.queryByRole('img', { name: '원본 클립' })).toBeNull();
   expect(screen.getByText('파일 없음')).toBeInTheDocument();
});

it('EvidenceRow shows 알 수 없음 when the value is unknown, never a number', () => {
   render(<EvidenceRow label="수요 증거" />);
   expect(screen.getByText('알 수 없음')).toBeInTheDocument();
});

it('ShotCard move buttons are disabled at the edges and call onMove', () => {
   const onMove = vi.fn();
   const { rerender } = render(<ShotCard shot={SHOTS[0]} index={0} total={3} selected={false} onSelect={() => {}} onMove={onMove} />);
   expect(screen.getByRole('button', { name: /위로 이동/ })).toBeDisabled();
   fireEvent.click(screen.getByRole('button', { name: /아래로 이동/ }));
   expect(onMove).toHaveBeenCalledWith('down');
   rerender(<ShotCard shot={SHOTS[2]} index={2} total={3} selected={false} onSelect={() => {}} onMove={onMove} />);
   expect(screen.getByRole('button', { name: /아래로 이동/ })).toBeDisabled();
});

it('MediaCard is a toggle button reflecting selection', () => {
   const onSelect = vi.fn();
   render(<MediaCard title="비 오는 도시" thumb={{ src: '/demo-media/rain-city.jpg', ratio: '16/9' }} selected onSelect={onSelect} />);
   const card = screen.getByRole('button', { name: /비 오는 도시/ });
   expect(card).toHaveAttribute('aria-pressed', 'true');
   fireEvent.click(card);
   expect(onSelect).toHaveBeenCalled();
});

it('every fixture record is marked demo', async () => {
   const f = await import('@/features/fixtures');
   for (const list of [f.PROJECTS, f.IDEAS, f.SHOTS, f.ASSETS]) for (const r of list) expect(r.demo).toBe(true);
});

it('MediaThumb falls back to the no-preview state when the image fails to load', () => {
   render(<MediaThumb ratio="16/9" alt="표지" src="/api/assets/x/thumb" />);
   const img = screen.getByRole('img', { name: '표지' });
   fireEvent.error(img);
   expect(screen.queryByRole('img', { name: '표지' })).toBeNull();
   expect(screen.getByText('미리보기 없음')).toBeInTheDocument();
});
