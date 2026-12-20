import { StatusChip, type Status } from '@/patterns/StatusChip';
import type { Job, JobStatus } from '@/lib/api';
import { cn } from '@/lib/cn';

const STATUS_MAP: Record<JobStatus, Status> = {
   queued: 'queued',
   running: 'running',
   waiting_user: 'waiting',
   succeeded: 'succeeded',
   failed: 'failed',
   canceled: 'canceled',
   interrupted: 'interrupted',
};

export const JOB_TYPE_LABELS: Record<string, string> = {
   'tools.selftest': 'FFmpeg 자가 진단',
   'assets.import': '에셋 가져오기',
   'assets.thumbnail': '썸네일 생성',
   'edit.render': '편집 렌더',
   'edit.preview': '편집 미리보기',
   'edit.silence': '정적 찾기',
   'edit.transcribe': '자막 음성 인식',
   'voice.tts': '음성 합성',
   'review.export': '승인본 내보내기',
   'agent.director': 'AI 디렉터 초안',
   'agent.scout': '레퍼런스 스카우트',
};

export function jobStatusChip(status: JobStatus) {
   return STATUS_MAP[status];
}

/** Local, deterministic time label (no relative "n분 전" drift in screenshots). */
export function formatTime(iso: string | null) {
   if (!iso) return '—';
   const d = new Date(iso);
   const p = (n: number) => String(n).padStart(2, '0');
   return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

export function JobRow({ job, selected, onSelect, compact = false }: { job: Job; selected?: boolean; onSelect?: () => void; compact?: boolean }) {
   const label = JOB_TYPE_LABELS[job.type] ?? job.type;
   const body = (
      <>
         <StatusChip status={STATUS_MAP[job.status]} />
         <span className="flex min-w-0 flex-col">
            <span className="text-body truncate font-medium text-text-primary">{label}</span>
            {!compact && job.error && <span className="text-meta truncate text-danger" title={job.error}>{job.error}</span>}
         </span>
         {!compact && <span className="text-meta text-text-muted tabular-nums">{job.attempt > 1 ? `${job.attempt}회차` : ''}</span>}
         <span className="text-mono text-text-muted">{formatTime(job.finishedAt ?? job.startedAt ?? job.createdAt)}</span>
      </>
   );
   const grid = compact ? 'grid-cols-[auto_minmax(0,1fr)_auto]' : 'grid-cols-[auto_minmax(0,1fr)_64px_150px]';
   if (!onSelect) return <div className={cn('grid items-center gap-3 px-3 py-2', grid)}>{body}</div>;
   return (
      <button
         type="button"
         aria-pressed={selected}
         onClick={onSelect}
         className={cn(
            'grid w-full items-center gap-3 rounded-card px-3 py-2 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50',
            grid,
            selected && 'bg-surface-selected'
         )}
      >
         {body}
      </button>
   );
}
