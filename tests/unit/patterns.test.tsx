import { render, screen } from '@testing-library/react';
import { StatusChip, STATUS_LABELS } from '@/patterns/StatusChip';
import { DemoBadge } from '@/patterns/DemoBadge';
import { EmptyState } from '@/patterns/EmptyState';
import { ErrorState } from '@/patterns/ErrorState';
import { PageHeader } from '@/layouts/PageHeader';
import { SidebarProvider } from '@/ui/sidebar';

it('StatusChip failed renders icon and text (never color alone)', () => {
   render(<StatusChip status="failed" />);
   const chip = screen.getByText('실패');
   expect(chip.closest('[data-slot="status-chip"]')!.querySelector('svg')).not.toBeNull();
});

it('StatusChip has a label for all 11 statuses', () => {
   expect(Object.keys(STATUS_LABELS)).toHaveLength(11);
});

it('DemoBadge has accessible label', () => {
   render(<DemoBadge />);
   expect(screen.getByLabelText('데모 데이터')).toHaveTextContent('Demo');
});

it('EmptyState renders title and optional action', () => {
   render(<EmptyState title="아직 없음" action={<button>만들기</button>} />);
   expect(screen.getByRole('heading', { name: '아직 없음' })).toBeInTheDocument();
   expect(screen.getByRole('button', { name: '만들기' })).toBeInTheDocument();
});

it('ErrorState shows retry when handler given', () => {
   const onRetry = vi.fn();
   render(<ErrorState title="실패했습니다" onRetry={onRetry} />);
   screen.getByRole('button', { name: '다시 시도' }).click();
   expect(onRetry).toHaveBeenCalled();
});

it('PageHeader renders heading, count and actions', () => {
   render(
      <SidebarProvider>
         <PageHeader title="프로젝트" count={3} actions={<button>새 프로젝트</button>} />
      </SidebarProvider>
   );
   expect(screen.getByRole('heading', { name: '프로젝트' })).toBeInTheDocument();
   expect(screen.getByText('3')).toBeInTheDocument();
   expect(screen.getByRole('button', { name: '새 프로젝트' })).toBeInTheDocument();
});
