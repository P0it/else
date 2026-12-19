import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { RotateCcw, Scissors, Undo2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Label } from '@/ui/label';
import { Progress } from '@/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { ACTIVE_JOB, api, ApiError, type Asset, type Caption, type EditVersion, type Job, type SilenceProposal } from '@/lib/api';
import { timecode } from '@/lib/format';
import { applyCuts, cutForSilence, normalizeCuts, round2, totalLength, type Cut, type EditState } from '@/features/project/edit-model';

/** Quiet left on each side of a cut silence, so the end and start of speech are not clipped. */
export const KEEP_SEC = 0.15;
const MIN_SILENCE = ['0.5', '0.8', '1.2'] as const;

type Candidate = Cut & { id: string; kind: 'silence' | 'line'; label: string };
type Applied = { before: EditState; count: number; removedSec: number; warnings: string[] };

/**
 * Transcript preview and proposed cuts (PRD FR-05, M3e). Proposals refer to the saved version's timeline: quiet stretches
 * found by FFmpeg silencedetect (checked by default) and, when speech recognition ran on that version, its transcript
 * lines (unchecked; pick retakes or mistakes). Applying splits clips around the chosen ranges — sources are untouched —
 * and moves captions, narration and music with the timeline. Nothing is saved until the owner saves a version, and the
 * cut can be reverted until then.
 */
export function CutsPanel({
   projectId,
   base,
   dirty,
   state,
   onChange,
   assetsById,
   silenceJobs,
   transcriptions,
}: {
   projectId: string;
   base: EditVersion | undefined;
   dirty: boolean;
   state: EditState;
   onChange: (s: EditState) => void;
   assetsById: Map<string, Asset>;
   silenceJobs: Job[];
   transcriptions: Job[];
}) {
   const qc = useQueryClient();
   const [minSec, setMinSec] = useState<(typeof MIN_SILENCE)[number]>('0.8');
   const [unchecked, setUnchecked] = useState<Set<string>>(new Set());
   const [checkedLines, setCheckedLines] = useState<Set<string>>(new Set());
   const [applied, setApplied] = useState<Applied | null>(null);
   // A different saved version starts over (its proposals and any revert point no longer apply).
   useEffect(() => {
      setApplied(null);
      setUnchecked(new Set());
      setCheckedLines(new Set());
   }, [base?.id]);

   const find = useMutation({
      mutationFn: () => api.findSilence(projectId, { editVersionId: base!.id, minSec: Number(minSec) }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['renders', projectId] }),
   });

   const job = silenceJobs.find((j) => (j.input as { editVersionId?: string } | null)?.editVersionId === base?.id);
   const silence = job?.status === 'succeeded' ? (job.output as SilenceProposal | null) : null;
   const transcript = transcriptions.find((j) => j.status === 'succeeded' && (j.output as { editVersionId?: string } | null)?.editVersionId === base?.id);
   const lines = useMemo(() => (transcript?.output as { captions?: Caption[] } | null)?.captions ?? [], [transcript]);
   const total = totalLength(base?.clips ?? []);

   const candidates = useMemo<Candidate[]>(() => {
      const out: Candidate[] = [];
      (silence?.silences ?? []).forEach((s, i) => {
         const cut = cutForSilence(s, KEEP_SEC, total);
         if (cut) out.push({ ...cut, id: `s${i}`, kind: 'silence', label: `정적 ${(s.endSec - s.startSec).toFixed(1)}초` });
      });
      lines.forEach((l, i) => out.push({ startSec: l.startSec, endSec: l.endSec, id: `l${i}`, kind: 'line', label: l.text }));
      return out.sort((a, b) => a.startSec - b.startSec);
   }, [silence, lines, total]);
   const chosen = candidates.filter((c) => (c.kind === 'silence' ? !unchecked.has(c.id) : checkedLines.has(c.id)));
   const removing = round2(normalizeCuts(chosen, total).reduce((s, c) => s + c.endSec - c.startSec, 0));
   const toggle = (c: Candidate, on: boolean) => {
      const set = (prev: Set<string>, add: boolean) => {
         const next = new Set(prev);
         if (add) next.add(c.id);
         else next.delete(c.id);
         return next;
      };
      if (c.kind === 'silence') setUnchecked((p) => set(p, !on));
      else setCheckedLines((p) => set(p, on));
   };
   const apply = () => {
      const r = applyCuts(state, chosen, (id) => assetsById.get(id)?.kind);
      setApplied({ before: state, count: chosen.length, removedSec: r.removedSec, warnings: r.warnings });
      onChange({ clips: r.clips, captions: r.captions, audio: r.audio });
   };

   const active = job && ACTIVE_JOB.includes(job.status);
   const blocked = !base ? '편집 버전을 먼저 저장하세요' : dirty && !applied ? '저장하지 않은 변경이 있습니다. 후보는 저장된 버전 기준이라 먼저 저장하세요' : null;

   return (
      <section aria-label="컷 제안" className="flex flex-col gap-3 rounded-card border border-border-subtle p-3">
         <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-section">컷 제안</h2>
            {job && <StatusChip status={jobStatusChip(job.status)} />}
            <div className="ml-auto flex items-center gap-2">
               <Label htmlFor="silence-min" className="text-meta text-text-muted">
                  정적 기준
               </Label>
               <Select value={minSec} onValueChange={(v) => setMinSec(v as typeof minSec)}>
                  <SelectTrigger id="silence-min" className="text-body h-7 w-auto gap-1.5">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {MIN_SILENCE.map((s) => (
                        <SelectItem key={s} value={s}>
                           {s}초 이상
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
               <Button size="xs" variant="outline" disabled={!!blocked || !!applied || find.isPending || !!active} title={blocked ?? undefined} onClick={() => find.mutate()}>
                  {job ? <RotateCcw aria-hidden /> : <Scissors aria-hidden />}
                  정적 찾기
               </Button>
            </div>
         </div>
         <p className="text-meta text-text-muted">
            저장된 버전의 소리(클립 소리와 내레이션, 음악 제외)에서 정적을 찾습니다. 음성 인식으로 자막 제안을 만들었다면 그 대본 줄도 골라 뺄 수 있습니다. 적용하면 클립을 나눠 그 구간을 빼고, 원본 파일은 그대로 둡니다.
         </p>
         {blocked && !applied && <p className="text-meta text-text-secondary">{blocked}</p>}
         {active && job.progress != null && <Progress value={Math.round(job.progress * 100)} aria-label="정적 찾기 진행률" />}
         {(find.error || job?.error) && (
            <p role="alert" className="text-meta break-words text-danger">
               {find.error ? (find.error instanceof ApiError ? find.error.message : '시작하지 못했습니다') : job?.error}
            </p>
         )}

         {applied ? (
            <div role="status" className="flex flex-col gap-2 rounded-control bg-surface-raised p-3">
               <p className="text-body">
                  컷 {applied.count}개를 적용해 {applied.removedSec.toFixed(2)}초 줄었습니다. 버전을 저장하면 새 버전이 됩니다.
               </p>
               {applied.warnings.map((w) => (
                  <p key={w} className="text-meta text-text-secondary">
                     {w}
                  </p>
               ))}
               <Button
                  size="xs"
                  variant="outline"
                  className="self-start"
                  title="적용하기 전 상태로 돌아갑니다. 적용 뒤에 바꾼 내용도 함께 사라집니다."
                  onClick={() => {
                     onChange(applied.before);
                     setApplied(null);
                  }}
               >
                  <Undo2 aria-hidden />
                  되돌리기
               </Button>
            </div>
         ) : (
            !blocked &&
            candidates.length > 0 && (
               <>
                  <ul aria-label="컷 후보" className="flex max-h-72 flex-col gap-1 overflow-auto">
                     {candidates.map((c) => {
                        const id = `cut-${c.id}`;
                        const on = c.kind === 'silence' ? !unchecked.has(c.id) : checkedLines.has(c.id);
                        return (
                           <li key={c.id} className="flex items-start gap-2 rounded-control px-1 py-1 hover:bg-surface-hover">
                              <Checkbox id={id} checked={on} onCheckedChange={(v) => toggle(c, v === true)} className="mt-0.5" />
                              <Label htmlFor={id} className="flex min-w-0 flex-1 items-baseline gap-2 font-normal">
                                 <span className="text-mono shrink-0 text-text-muted">
                                    {timecode(c.startSec)}–{timecode(c.endSec)}
                                 </span>
                                 <span className={c.kind === 'silence' ? 'text-body text-text-secondary' : 'text-body min-w-0 break-words'}>{c.label}</span>
                              </Label>
                           </li>
                        );
                     })}
                  </ul>
                  <div className="flex flex-wrap items-center gap-2">
                     <span className="text-meta text-text-secondary" aria-live="polite">
                        선택 {chosen.length}개 · {removing.toFixed(2)}초 줄어듭니다 ({total.toFixed(2)}초 → {(total - removing).toFixed(2)}초)
                     </span>
                     <Button size="xs" className="ml-auto" disabled={chosen.length === 0} onClick={apply}>
                        <Scissors aria-hidden />
                        선택한 컷 적용
                     </Button>
                  </div>
               </>
            )
         )}
         {!applied && !blocked && silence && candidates.length === 0 && <p className="text-meta text-text-secondary">{silence.minSec}초 이상인 정적이 없습니다.</p>}
      </section>
   );
}
