import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Loader2, Sparkles, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { api, ApiError, type Job } from '@/lib/api';
import { agentApi, type Proposal } from '@/lib/agent-api';

const ACTIVE = ['queued', 'running'];

/** Latest director job for this project (from the job list), refreshed while it runs. */
function useDirectorJob(projectId: string) {
   const jobs = useQuery({
      queryKey: ['jobs', 'agent.director', projectId],
      queryFn: () => api.jobs(100),
      select: (d) => d.jobs.find((j: Job) => j.type === 'agent.director' && (j.input as { projectId?: string })?.projectId === projectId) ?? null,
      refetchInterval: (q) => {
         const latest = q.state.data?.jobs.find((j: Job) => j.type === 'agent.director' && (j.input as { projectId?: string })?.projectId === projectId);
         return latest && ACTIVE.includes(latest.status) ? 1000 : false;
      },
   });
   return jobs;
}

/** "AI 초안" button for the script stage. Starts the director agent; the result is reviewed in DirectorReview. */
export function DirectorDraftButton({ projectId }: { projectId: string }) {
   const qc = useQueryClient();
   const job = useDirectorJob(projectId);
   const start = useMutation({
      mutationFn: () => agentApi.startDirector(projectId),
      onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'agent.director', projectId] }),
   });
   const busy = job.data && ACTIVE.includes(job.data.status);
   const waiting = job.data?.status === 'waiting_user';
   return (
      <div className="flex items-center gap-2">
         <Button size="sm" variant="outline" disabled={start.isPending || !!busy || waiting} onClick={() => start.mutate()} title={waiting ? '아래 제안을 먼저 검토하세요' : undefined}>
            {busy ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
            {busy ? 'AI 초안 작성 중' : 'AI 초안 요청'}
         </Button>
         {start.isError && <span className="text-meta text-danger">{start.error instanceof ApiError ? start.error.message : String(start.error)}</span>}
      </div>
   );
}

function ProposalReview({ proposal, onDone }: { proposal: Proposal; onDone: () => void }) {
   const draft = proposal.payload;
   const [useScript, setUseScript] = useState(!!draft.script);
   const [picked, setPicked] = useState<Set<number>>(() => new Set(draft.shots.map((_, i) => i)));
   useEffect(() => {
      setUseScript(!!draft.script);
      setPicked(new Set(draft.shots.map((_, i) => i)));
   }, [proposal.id, draft.script, draft.shots]);
   const apply = useMutation({ mutationFn: () => agentApi.apply(proposal.id, { payloadHash: proposal.payloadHash, script: useScript, shotIndexes: [...picked] }), onSuccess: onDone });
   const reject = useMutation({ mutationFn: () => agentApi.reject(proposal.id, proposal.payloadHash), onSuccess: onDone });
   const toggle = (i: number) =>
      setPicked((s) => {
         const n = new Set(s);
         if (n.has(i)) n.delete(i);
         else n.add(i);
         return n;
      });
   const nothing = !useScript && picked.size === 0;
   const error = apply.error ?? reject.error;

   return (
      <section aria-labelledby="director-review-title" className="flex flex-col gap-4 rounded-card border border-border-subtle bg-surface-raised p-4">
         <div className="flex flex-wrap items-center gap-2">
            <h3 id="director-review-title" className="text-body-lg font-medium">
               AI 디렉터 제안 검토
            </h3>
            <StatusChip status="waiting" />
            <span className="text-meta text-text-muted">
               반영하기 전에는 프로젝트가 바뀌지 않습니다.
               {proposal.run?.model ? ` 모델 ${proposal.run.model}.` : ''}
            </span>
         </div>

         {draft.missingFacts.length > 0 && (
            <div className="flex flex-col gap-1">
               <h4 className="text-meta font-medium text-warning">확인이 필요한 사실</h4>
               <ul className="text-body list-disc pl-5">
                  {draft.missingFacts.map((f) => (
                     <li key={f}>{f}</li>
                  ))}
               </ul>
            </div>
         )}

         {draft.script ? (
            <label className="flex items-start gap-3">
               <Checkbox checked={useScript} onCheckedChange={(v) => setUseScript(v === true)} aria-label="대본 초안 반영" className="mt-1" />
               <span className="flex min-w-0 flex-col gap-1">
                  <span className="text-body font-medium">대본 초안 — 새 버전으로 추가 (승인된 버전은 그대로)</span>
                  <span className="text-body whitespace-pre-wrap text-text-secondary">{draft.script.text}</span>
               </span>
            </label>
         ) : (
            <p className="text-meta text-text-muted">새 대본 제안 없음</p>
         )}

         <div className="flex flex-col gap-2">
            <h4 className="text-body font-medium">샷 제안 {draft.shots.length}개 — 선택한 샷을 샷리스트 끝에 추가</h4>
            <ul className="flex flex-col gap-2">
               {draft.shots.map((s, i) => (
                  <li key={i}>
                     <label className="flex items-start gap-3">
                        <Checkbox checked={picked.has(i)} onCheckedChange={() => toggle(i)} aria-label={`샷 ${i + 1} ${s.title} 반영`} className="mt-1" />
                        <span className="flex min-w-0 flex-col">
                           <span className="text-body">
                              {i + 1}. {s.title} <span className="text-meta text-text-muted">· {s.sourceType} · {s.durationSec}초</span>
                           </span>
                           {(s.purpose || s.framing) && <span className="text-meta text-text-muted">{[s.purpose, s.framing, s.motion].filter(Boolean).join(' · ')}</span>}
                        </span>
                     </label>
                  </li>
               ))}
            </ul>
         </div>

         {draft.notes && <p className="text-meta text-text-muted">메모: {draft.notes}</p>}
         {error && <p className="text-meta text-danger">{error instanceof ApiError ? error.message : String(error)}</p>}
         <div className="flex gap-2">
            <Button size="sm" variant="secondary" disabled={nothing || apply.isPending || reject.isPending} onClick={() => apply.mutate()}>
               <Check aria-hidden />
               선택 항목 반영
            </Button>
            <Button size="sm" variant="ghost" disabled={apply.isPending || reject.isPending} onClick={() => reject.mutate()}>
               <X aria-hidden />
               반려
            </Button>
         </div>
      </section>
   );
}

/** Shows the running/failed state of the latest director job, or the pending proposal to review. */
export function DirectorReview({ projectId }: { projectId: string }) {
   const qc = useQueryClient();
   const job = useDirectorJob(projectId);
   const status = job.data?.status;
   const proposals = useQuery({ queryKey: ['proposals', projectId], queryFn: () => agentApi.proposals(projectId), enabled: status === 'waiting_user' });
   const pending = proposals.data?.proposals.find((p) => p.status === 'pending');
   const onDone = () => {
      qc.invalidateQueries({ queryKey: ['proposals', projectId] });
      qc.invalidateQueries({ queryKey: ['jobs'] });
      qc.invalidateQueries({ queryKey: ['scripts', projectId] });
      qc.invalidateQueries({ queryKey: ['shots', projectId] });
      qc.invalidateQueries({ queryKey: ['project', projectId] });
   };

   if (!job.data) return null;
   if (status && ACTIVE.includes(status))
      return (
         <p role="status" className="text-meta flex items-center gap-2 text-text-secondary">
            <StatusChip status={jobStatusChip(status)} /> AI 디렉터가 브리프와 현재 대본·샷을 읽고 제안을 만들고 있습니다.
         </p>
      );
   if (status === 'failed' || status === 'interrupted')
      return (
         <p role="alert" className="text-meta flex items-center gap-2 text-danger">
            <StatusChip status={jobStatusChip(status)} /> AI 초안 실패: {job.data.error ?? '서버 재시작으로 중단됨'}
         </p>
      );
   if (status === 'waiting_user' && pending) return <ProposalReview proposal={pending} onDone={onDone} />;
   return null;
}
