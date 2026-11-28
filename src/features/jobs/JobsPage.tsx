import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ListChecks, Play, RotateCcw, Square } from 'lucide-react';
import { Button } from '@/ui/button';
import { Progress } from '@/ui/progress';
import { PageHeader } from '@/layouts/PageHeader';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { JobRow, JOB_TYPE_LABELS, formatTime } from '@/patterns/JobRow';
import { StatusChip } from '@/patterns/StatusChip';
import { MetaList } from '@/patterns/MetaList';
import { jobStatusChip } from '@/patterns/JobRow';
import { useMediaQuery } from '@/lib/use-media-query';
import { ACTIVE_JOB, api, type Job } from '@/lib/api';
import { cn } from '@/lib/cn';

const RETRYABLE = ['failed', 'canceled', 'interrupted'];

function JobDetail({ id, onRetried }: { id: string; onRetried: (j: Job) => void }) {
   const qc = useQueryClient();
   const job = useQuery({
      queryKey: ['job', id],
      queryFn: () => api.job(id),
      refetchInterval: (q) => (q.state.data && ACTIVE_JOB.includes(q.state.data.status) ? 800 : false),
   });
   const invalidate = () => {
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['job', id] });
   };
   const cancel = useMutation({ mutationFn: () => api.cancelJob(id), onSuccess: invalidate });
   const retry = useMutation({
      mutationFn: () => api.retryJob(id),
      onSuccess: (j) => {
         invalidate();
         onRetried(j);
      },
   });
   if (job.isError) return <ServerError error={job.error} onRetry={() => job.refetch()} />;
   const j = job.data;
   if (!j) return null;
   return (
      <div className="flex flex-col gap-4">
         <div className="flex items-center gap-2">
            <StatusChip status={jobStatusChip(j.status)} />
            <div className="ml-auto flex gap-2">
               {ACTIVE_JOB.includes(j.status) && (
                  <Button size="xs" variant="outline" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
                     <Square aria-hidden />
                     취소
                  </Button>
               )}
               {RETRYABLE.includes(j.status) && (
                  <Button size="xs" variant="secondary" onClick={() => retry.mutate()} disabled={retry.isPending}>
                     <RotateCcw aria-hidden />
                     다시 시도
                  </Button>
               )}
            </div>
         </div>
         {j.progress !== null && j.status === 'running' && <Progress value={Math.round(j.progress * 100)} aria-label="진행률" />}
         {j.error && <p className="text-body rounded-control border border-border-subtle bg-surface-raised p-3 break-words text-danger">{j.error}</p>}
         <MetaList
            items={[
               ['유형', JOB_TYPE_LABELS[j.type] ?? j.type],
               ['회차', j.parentId ? `${j.attempt}회차 (원본 ${j.parentId.slice(0, 8)})` : `${j.attempt}회차`],
               ['생성', formatTime(j.createdAt)],
               ['시작', formatTime(j.startedAt)],
               ['종료', formatTime(j.finishedAt)],
               ['ID', <span className="text-mono">{j.id.slice(0, 8)}</span>],
            ]}
         />
         <section aria-label="로그" className="flex flex-col gap-1.5">
            <h3 className="text-meta font-medium text-text-secondary">로그</h3>
            <ol className="flex flex-col gap-1 rounded-control border border-border-subtle bg-surface-raised p-3">
               {j.events.map((e) => (
                  <li key={e.id} className="text-mono grid grid-cols-[64px_minmax(0,1fr)] gap-2">
                     <span className="text-text-muted">{formatTime(e.at).slice(11)}</span>
                     <span className={cn('break-words', e.level === 'error' ? 'text-danger' : e.level === 'warn' ? 'text-warning' : 'text-text-primary')}>{e.message}</span>
                  </li>
               ))}
            </ol>
         </section>
      </div>
   );
}

export function JobsPage() {
   const qc = useQueryClient();
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const jobs = useQuery({
      queryKey: ['jobs'],
      queryFn: () => api.jobs(),
      refetchInterval: (q) => (q.state.data?.jobs.some((j) => ACTIVE_JOB.includes(j.status)) ? 1000 : false),
   });
   const [selectedId, setSelectedId] = useState<string | null>(null);
   const [open, setOpen] = useState(false);
   const select = (id: string) => {
      setSelectedId(id);
      setOpen(true);
   };
   const selftest = useMutation({
      mutationFn: () => api.createJob('tools.selftest'),
      onSuccess: (j) => {
         qc.invalidateQueries({ queryKey: ['jobs'] });
         if (wide) select(j.id);
      },
   });
   const list = jobs.data?.jobs ?? [];

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader
            title="작업"
            count={jobs.data ? list.length : undefined}
            actions={
               <Button size="xs" variant="secondary" onClick={() => selftest.mutate()} disabled={selftest.isPending || jobs.isError}>
                  <Play aria-hidden />
                  자가 진단 실행
               </Button>
            }
         />
         <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-4">
               {jobs.isError ? (
                  <ServerError error={jobs.error} onRetry={() => jobs.refetch()} />
               ) : jobs.isPending ? null : list.length === 0 ? (
                  <EmptyState
                     icon={ListChecks}
                     title="아직 실행된 작업이 없습니다"
                     description="가져오기·썸네일 같은 작업이 실제 상태로 여기에 기록됩니다. 자가 진단으로 FFmpeg 실행을 확인할 수 있습니다."
                  />
               ) : (
                  <ul aria-label="작업 목록" className="flex flex-col">
                     {list.map((j) => (
                        <li key={j.id}>
                           <JobRow job={j} selected={open && j.id === selectedId} onSelect={() => select(j.id)} />
                        </li>
                     ))}
                  </ul>
               )}
            </div>
            {selectedId && (
               <Inspector open={open} onOpenChange={setOpen} title="작업 상세" description="실제 작업 상태와 로그">
                  <JobDetail id={selectedId} onRetried={(j) => select(j.id)} />
               </Inspector>
            )}
         </div>
      </div>
   );
}
