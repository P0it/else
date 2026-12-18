import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AudioLines, FileUp, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Progress } from '@/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { StatusChip } from '@/patterns/StatusChip';
import { formatTime, jobStatusChip } from '@/patterns/JobRow';
import { ACTIVE_JOB, api, ApiError, type Caption, type CaptionLanguage, type EditVersion, type Job } from '@/lib/api';
import { captionProblem, captionsFromSrt, nextCaption, round2 } from '@/features/project/edit-model';

const LANGUAGES: Record<CaptionLanguage, string> = { ko: '한국어', en: '영어', auto: '자동 감지' };

function SecondsField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
   return (
      <div className="flex flex-col gap-1">
         <Label htmlFor={id} className="text-meta text-text-muted">
            {label}
         </Label>
         <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={0.1}
            min={0}
            defaultValue={value}
            key={value}
            className="h-7 w-20"
            onBlur={(e) => {
               const n = Number(e.target.value);
               if (e.target.value !== '' && Number.isFinite(n) && n !== value) onChange(round2(n));
            }}
         />
      </div>
   );
}

type Proposal = { editVersionId: string; captions: Caption[] };

/**
 * Captions (M3c) on the edit's output timeline. Typed by hand, imported from SRT, or proposed by local speech
 * recognition (whisper.cpp through FFmpeg; audio never leaves the machine). A proposal is applied only on request,
 * and captions are saved with the next edit version.
 */
export function CaptionsPanel({
   projectId,
   captions,
   onChange,
   total,
   base,
   dirty,
   transcriptions,
}: {
   projectId: string;
   captions: Caption[];
   onChange: (c: Caption[]) => void;
   total: number;
   base: EditVersion | undefined;
   dirty: boolean;
   transcriptions: Job[];
}) {
   const qc = useQueryClient();
   const asrQ = useQuery({ queryKey: ['asr'], queryFn: api.asr, staleTime: 60_000 });
   const [language, setLanguage] = useState<CaptionLanguage>('ko');
   const [importNote, setImportNote] = useState<string | null>(null);
   const [applied, setApplied] = useState<string | null>(null);
   const fileRef = useRef<HTMLInputElement>(null);

   const transcribe = useMutation({
      mutationFn: () => api.transcribe(projectId, { editVersionId: base!.id, language }),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['renders', projectId] }),
   });
   const retry = useMutation({ mutationFn: (id: string) => api.retryJob(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['renders', projectId] }) });

   const update = (i: number, c: Caption) => onChange(captions.map((x, j) => (j === i ? c : x)));
   const latest = transcriptions[0];
   const proposal = latest?.status === 'succeeded' ? (latest.output as Proposal | null) : null;
   const showProposal = proposal && proposal.editVersionId === base?.id && applied !== latest.id;
   const asr = asrQ.data;
   const blockedReason = !asr?.available
      ? `음성 인식 모델이 없습니다. ${asr?.folder ?? '작업 폴더의 models'} 에 ggml-small.bin 을 두세요.`
      : !base || dirty
        ? '편집 버전을 먼저 저장하세요. 저장된 버전의 소리를 인식합니다.'
        : null;

   return (
      <section aria-label="자막" className="flex flex-col gap-3 rounded-card border border-border-subtle p-3">
         <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-section">자막 {captions.length}개</h2>
            <div className="ml-auto flex flex-wrap items-center gap-2">
               <Select value={language} onValueChange={(v) => setLanguage(v as CaptionLanguage)}>
                  <SelectTrigger aria-label="인식 언어" className="text-body h-7 w-auto gap-1.5">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {(Object.keys(LANGUAGES) as CaptionLanguage[]).map((l) => (
                        <SelectItem key={l} value={l}>
                           {LANGUAGES[l]}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
               <Button
                  size="xs"
                  variant="outline"
                  disabled={!!blockedReason || transcribe.isPending || (latest && ACTIVE_JOB.includes(latest.status))}
                  title={blockedReason ?? undefined}
                  onClick={() => transcribe.mutate()}
               >
                  <AudioLines aria-hidden />
                  음성으로 자막 만들기
               </Button>
               <Button size="xs" variant="outline" onClick={() => fileRef.current?.click()}>
                  <FileUp aria-hidden />
                  SRT 불러오기
               </Button>
               <input
                  ref={fileRef}
                  type="file"
                  accept=".srt,text/plain"
                  className="hidden"
                  aria-label="SRT 파일"
                  onChange={async (e) => {
                     const f = e.target.files?.[0];
                     e.target.value = '';
                     if (!f) return;
                     const list = captionsFromSrt(await f.text(), total);
                     if (list.length === 0) return setImportNote(`${f.name}: 읽을 수 있는 자막이 없습니다`);
                     onChange(list);
                     setImportNote(`${f.name}에서 자막 ${list.length}개를 불러왔습니다. 저장하면 새 버전에 들어갑니다.`);
                  }}
               />
               <Button size="xs" variant="outline" disabled={total <= 0} onClick={() => onChange([...captions, nextCaption(captions, total)])}>
                  <Plus aria-hidden />
                  자막 추가
               </Button>
            </div>
         </div>
         <p className="text-meta text-text-muted">
            {blockedReason ?? `음성 인식은 이 PC에서만 실행합니다(${asr?.model ?? 'whisper'}). 결과는 제안으로 보여 주고, 적용해야 바뀝니다.`}
         </p>
         {importNote && (
            <p role="status" className="text-meta text-text-secondary">
               {importNote}
            </p>
         )}
         {transcribe.error && (
            <p role="alert" className="text-meta text-danger">
               {transcribe.error instanceof ApiError ? transcribe.error.message : '음성 인식을 시작하지 못했습니다'}
            </p>
         )}

         {latest && latest.status !== 'succeeded' && (
            <div className="flex flex-col gap-1.5 rounded-card border border-border-subtle p-2">
               <div className="flex items-center gap-2">
                  <StatusChip status={jobStatusChip(latest.status)} />
                  <span className="text-body">음성 인식</span>
                  <span className="text-meta ml-auto text-text-muted">{formatTime(latest.createdAt)}</span>
               </div>
               {ACTIVE_JOB.includes(latest.status) && latest.progress != null && <Progress value={Math.round(latest.progress * 100)} aria-label="음성 인식 진행률" />}
               {latest.error && <p className="text-meta break-words text-danger">{latest.error}</p>}
               {['failed', 'canceled', 'interrupted'].includes(latest.status) && (
                  <Button size="xs" variant="outline" className="self-start" onClick={() => retry.mutate(latest.id)} disabled={retry.isPending}>
                     <RotateCcw aria-hidden />
                     다시 시도
                  </Button>
               )}
            </div>
         )}

         {showProposal && (
            <div role="region" aria-label="자막 제안" className="flex flex-col gap-2 rounded-card border border-accent-primary bg-surface-selected p-2">
               <p className="text-body">
                  {proposal.captions.length ? `음성 인식으로 자막 ${proposal.captions.length}개를 찾았습니다.` : '음성 인식 결과 자막을 찾지 못했습니다.'}
               </p>
               {proposal.captions.length > 0 && (
                  <ul className="text-meta flex flex-col gap-0.5 text-text-secondary">
                     {proposal.captions.slice(0, 3).map((c) => (
                        <li key={c.id} className="truncate">
                           <span className="text-mono">{c.startSec.toFixed(1)}s</span> {c.text}
                        </li>
                     ))}
                     {proposal.captions.length > 3 && <li>외 {proposal.captions.length - 3}개</li>}
                  </ul>
               )}
               <div className="flex gap-2">
                  {proposal.captions.length > 0 && (
                     <Button size="xs" onClick={() => (onChange(proposal.captions.map((c) => ({ ...c }))), setApplied(latest.id))}>
                        {captions.length ? '지금 자막을 제안으로 바꾸기' : '제안 적용'}
                     </Button>
                  )}
                  <Button size="xs" variant="ghost" onClick={() => setApplied(latest.id)}>
                     닫기
                  </Button>
               </div>
            </div>
         )}

         {captions.length > 0 && (
            <ol aria-label="자막 목록" className="flex flex-col gap-2">
               {captions.map((c, i) => {
                  const no = String(i + 1).padStart(2, '0');
                  const problem = captionProblem(c, total);
                  return (
                     <li key={c.id} className="flex flex-col gap-1">
                        <div className="flex items-end gap-2">
                           <span className="text-mono pb-1 text-text-muted">#{no}</span>
                           <SecondsField id={`cs-${c.id}`} label="시작" value={c.startSec} onChange={(n) => update(i, { ...c, startSec: n })} />
                           <SecondsField id={`ce-${c.id}`} label="끝" value={c.endSec} onChange={(n) => update(i, { ...c, endSec: n })} />
                           <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <Label htmlFor={`ct-${c.id}`} className="text-meta text-text-muted">
                                 내용
                              </Label>
                              <Input id={`ct-${c.id}`} value={c.text} maxLength={300} className="h-7" onChange={(e) => update(i, { ...c, text: e.target.value })} />
                           </div>
                           <Button size="icon" variant="ghost" className="size-7" aria-label={`${no}번 자막 지우기`} onClick={() => onChange(captions.filter((_, j) => j !== i))}>
                              <Trash2 aria-hidden />
                           </Button>
                        </div>
                        {problem && (
                           <p className="text-meta text-danger" role="alert">
                              {no}번 자막: {problem}
                           </p>
                        )}
                     </li>
                  );
               })}
            </ol>
         )}
      </section>
   );
}
