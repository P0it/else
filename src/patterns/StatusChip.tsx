import {
   Ban,
   CheckCircle2,
   CircleDashed,
   CircleDot,
   Clock,
   Download,
   Hourglass,
   Loader2,
   PauseCircle,
   XCircle,
   type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/cn';

/** Production (FR-04) + Job (FR-07) statuses. Icon + text always; color never alone. */
export type Status =
   | 'planned'
   | 'ready'
   | 'waiting'
   | 'imported'
   | 'approved'
   | 'failed'
   | 'queued'
   | 'running'
   | 'succeeded'
   | 'canceled'
   | 'interrupted';

export const STATUS_LABELS: Record<Status, string> = {
   planned: '계획됨',
   ready: '준비됨',
   waiting: '대기 중',
   imported: '가져옴',
   approved: '승인됨',
   failed: '실패',
   queued: '대기열',
   running: '실행 중',
   succeeded: '성공',
   canceled: '취소됨',
   interrupted: '중단됨',
};

const STATUS_META: Record<Status, { icon: LucideIcon; tone: 'neutral' | 'accent' | 'success' | 'warning' | 'danger' }> = {
   planned: { icon: CircleDashed, tone: 'neutral' },
   ready: { icon: CircleDot, tone: 'accent' },
   waiting: { icon: Hourglass, tone: 'warning' },
   imported: { icon: Download, tone: 'accent' },
   approved: { icon: CheckCircle2, tone: 'success' },
   failed: { icon: XCircle, tone: 'danger' },
   queued: { icon: Clock, tone: 'neutral' },
   running: { icon: Loader2, tone: 'accent' },
   succeeded: { icon: CheckCircle2, tone: 'success' },
   canceled: { icon: Ban, tone: 'neutral' },
   interrupted: { icon: PauseCircle, tone: 'warning' },
};

const TONE_CLASS = {
   neutral: 'text-text-secondary',
   accent: 'text-accent-primary',
   success: 'text-success',
   warning: 'text-warning',
   danger: 'text-danger',
} as const;

export function StatusChip({ status, label, className }: { status: Status; label?: string; className?: string }) {
   const { icon: Icon, tone } = STATUS_META[status];
   return (
      <span
         data-slot="status-chip"
         data-status={status}
         className={cn(
            'text-meta inline-flex h-5 items-center gap-1 rounded-control border border-border-subtle bg-surface-raised pr-1.5 pl-1 font-medium text-text-primary',
            className
         )}
      >
         <Icon className={cn('size-3', TONE_CLASS[tone], status === 'running' && 'motion-safe:animate-spin')} aria-hidden />
         <span>{label ?? STATUS_LABELS[status]}</span>
      </span>
   );
}
