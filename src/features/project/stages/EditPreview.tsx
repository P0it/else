import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Eye, RotateCcw } from 'lucide-react';
import { Button } from '@/ui/button';
import { Progress } from '@/ui/progress';
import { MediaFrame } from '@/patterns/MediaFrame';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { ACTIVE_JOB, api, ApiError, previewMediaUrl, type PreviewRequest } from '@/lib/api';
import { cn } from '@/lib/cn';

/** What the preview depends on, ignoring client-only ids (same idea as the server's preview key). */
export function previewSignature(r: PreviewRequest) {
   const strip = <T extends { id: string }>(l: T[]) => l.map(({ id: _id, ...rest }) => rest);
   return JSON.stringify({ ...r, clips: strip(r.clips), captions: r.burnCaptions ? strip(r.captions) : [], audio: strip(r.audio), burnCaptions: r.burnCaptions && r.captions.length > 0 });
}

type Shown = { key: string; jobId?: string; signature: string; aspect: PreviewRequest['aspect'] };

/**
 * Low-resolution preview of the current edit, saved or not (M3e). The server renders it through the same FFmpeg graph as
 * the final render, so captions, narration, music, ducking and loudness are what the render will have. It is never a
 * render: it cannot be approved or exported.
 */
export function EditPreview({ projectId, request, blocked }: { projectId: string; request: PreviewRequest; blocked: string | null }) {
   const [shown, setShown] = useState<Shown | null>(null);
   const signature = previewSignature(request);
   const start = useMutation({
      mutationFn: () => api.preview(projectId, request),
      onSuccess: (r) => setShown({ key: r.key, jobId: r.ready ? undefined : r.jobId, signature, aspect: request.aspect }),
   });
   const jobQ = useQuery({
      queryKey: ['job', shown?.jobId],
      queryFn: () => api.job(shown!.jobId!),
      enabled: !!shown?.jobId,
      refetchInterval: (q) => (q.state.data && !ACTIVE_JOB.includes(q.state.data.status) ? false : 500),
   });
   const job = shown?.jobId ? jobQ.data : undefined;
   const ready = shown && (!shown.jobId || job?.status === 'succeeded');
   const active = job && ACTIVE_JOB.includes(job.status);
   const stale = shown && shown.signature !== signature;
   const vertical = shown?.aspect === '9:16';

   return (
      <section aria-label="편집 미리보기" className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
         <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-section">미리보기</h2>
            {job && <StatusChip status={jobStatusChip(job.status)} />}
            <Button size="xs" variant="outline" className="ml-auto" disabled={!!blocked || start.isPending || !!active} title={blocked ?? undefined} onClick={() => start.mutate()}>
               {shown ? <RotateCcw aria-hidden /> : <Eye aria-hidden />}
               {shown ? '다시 만들기' : '미리보기 만들기'}
            </Button>
         </div>
         {active && job.progress != null && <Progress value={Math.round(job.progress * 100)} aria-label="미리보기 진행률" />}
         {start.error && (
            <p role="alert" className="text-meta text-danger">
               {start.error instanceof ApiError ? start.error.message : '미리보기를 시작하지 못했습니다'}
            </p>
         )}
         {job?.error && (
            <p role="alert" className="text-meta break-words text-danger">
               {job.error}
            </p>
         )}
         {ready && (
            <MediaFrame ratio={vertical ? '9/16' : '16/9'} className={cn('bg-surface-raised', vertical && 'mx-auto w-full max-w-48')}>
               <video key={shown.key} src={previewMediaUrl(projectId, shown.key)} controls preload="metadata" aria-label="편집 미리보기 재생" className="absolute inset-0 size-full object-contain" />
            </MediaFrame>
         )}
         {stale && (
            <p role="status" className="text-meta text-text-secondary">
               만든 뒤 편집이 바뀌었습니다. 다시 만들어야 반영됩니다.
            </p>
         )}
         <p className="text-meta text-text-muted">
            {(shown?.aspect ?? request.aspect) === '9:16' ? '360×640' : '640×360'} 저해상도. 저장하지 않은 편집도 아래 렌더 설정 그대로(자막·내레이션·음악·음량) 만듭니다. 승인과 내보내기는 렌더 결과로 합니다.
         </p>
      </section>
   );
}
