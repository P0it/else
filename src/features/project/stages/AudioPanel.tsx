import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardCopy, FileAudio, Mic, Music, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Progress } from '@/ui/progress';
import { Textarea } from '@/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { EmptyState } from '@/patterns/EmptyState';
import { StatusChip } from '@/patterns/StatusChip';
import { formatTime, jobStatusChip } from '@/patterns/JobRow';
import { ACTIVE_JOB, api, ApiError, type Asset, type AudioMix, type AudioRole, type AudioTrack, type Job } from '@/lib/api';
import { copyText } from '@/lib/clipboard';
import { formatDuration } from '@/lib/format';
import { audioProblem, isAudioSource, round2, trackFor } from '@/features/project/edit-model';

const ROLE: Record<AudioRole, { label: string; add: string }> = {
   voice: { label: '내레이션', add: '오디오 파일 넣기' },
   music: { label: '배경음악', add: '음악 넣기' },
};
const ORIGINAL_LEVELS: { value: number; label: string }[] = [
   { value: 0, label: '그대로' },
   { value: -6, label: '조금 줄이기 (-6dB)' },
   { value: -12, label: '많이 줄이기 (-12dB)' },
   { value: -60, label: '끄기' },
];
const SPEEDS = [
   { value: -2, label: '느리게' },
   { value: 0, label: '보통' },
   { value: 2, label: '빠르게' },
];

function SecField({ id, label, value, onChange, min = 0, step = 0.1, width = 'w-20' }: { id: string; label: string; value: number; onChange: (n: number) => void; min?: number; step?: number; width?: string }) {
   return (
      <div className="flex flex-col gap-1">
         <Label htmlFor={id} className="text-meta text-text-muted">
            {label}
         </Label>
         <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={step}
            min={min}
            defaultValue={value}
            key={value}
            className={`h-7 ${width}`}
            onBlur={(e) => {
               const n = Number(e.target.value);
               if (e.target.value !== '' && Number.isFinite(n) && n !== value) onChange(round2(n));
            }}
         />
      </div>
   );
}

function AudioSourceDialog({ role, open, onOpenChange, assets, linked, onPick }: { role: AudioRole; open: boolean; onOpenChange: (v: boolean) => void; assets: Asset[]; linked: Set<string>; onPick: (a: Asset) => void }) {
   const usable = assets.filter(isAudioSource).sort((a, b) => Number(linked.has(b.id)) - Number(linked.has(a.id)) || Number(b.kind === 'audio') - Number(a.kind === 'audio'));
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="sm:max-w-xl">
            <DialogHeader>
               <DialogTitle>{ROLE[role].label} 넣기</DialogTitle>
               <DialogDescription>
                  {role === 'voice'
                     ? '직접 녹음한 파일이나 외부 음성 서비스에서 받은 파일을 라이브러리에서 고릅니다.'
                     : '라이브러리의 음악 파일을 고릅니다. 출처와 라이선스는 라이브러리 권리 메모에 적어 두면 내보내기 매니페스트에 남습니다.'}
               </DialogDescription>
            </DialogHeader>
            {usable.length === 0 ? (
               <EmptyState icon={FileAudio} title="쓸 수 있는 오디오가 없습니다" description="허용 폴더의 오디오 파일을 라이브러리로 먼저 가져오세요." className="py-8" />
            ) : (
               <ul aria-label="오디오 소스" className="flex max-h-96 flex-col gap-1 overflow-auto">
                  {usable.map((a) => (
                     <li key={a.id}>
                        <button
                           type="button"
                           onClick={() => onPick(a)}
                           aria-label={`${a.name} 넣기`}
                           className="flex w-full min-w-0 items-center gap-2 rounded-control px-2 py-1.5 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                           <FileAudio aria-hidden className="size-4 shrink-0 text-text-muted" />
                           <span className="text-body min-w-0 flex-1 truncate" title={a.name}>
                              {a.name}
                           </span>
                           {linked.has(a.id) && <span className="text-meta shrink-0 text-text-muted">이 프로젝트</span>}
                           {!a.rights.trim() && <span className="text-meta shrink-0 text-warning">권리 메모 없음</span>}
                           <span className="text-mono shrink-0 text-text-secondary">{formatDuration(a.durationSec)}</span>
                        </button>
                     </li>
                  ))}
               </ul>
            )}
            <DialogFooter>
               <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  닫기
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}

/** AI narration: the OS's own voices (free, on this PC), or an outside voice service by hand-off (copy the script, import the file). */
function VoiceDialog({ projectId, open, onOpenChange, onStarted }: { projectId: string; open: boolean; onOpenChange: (v: boolean) => void; onStarted: (jobId: string) => void }) {
   const voicesQ = useQuery({ queryKey: ['voices'], queryFn: api.voices, enabled: open, staleTime: Infinity });
   const scriptsQ = useQuery({ queryKey: ['scripts', projectId], queryFn: () => api.scripts(projectId), enabled: open });
   const voices = [...(voicesQ.data?.voices ?? [])].sort((a, b) => Number(b.language.startsWith('ko')) - Number(a.language.startsWith('ko')));
   const [voiceId, setVoiceId] = useState('');
   const [rate, setRate] = useState(0);
   const [text, setText] = useState<string | null>(null);
   const script = scriptsQ.data?.versions.find((v) => v.approved) ?? scriptsQ.data?.versions[0];
   const value = text ?? script?.text ?? '';
   const chosen = voiceId || voices[0]?.id || '';
   const make = useMutation({
      mutationFn: () => api.makeVoice(projectId, { text: value, voiceId: chosen, rate }),
      onSuccess: (r) => {
         onStarted(r.jobId);
         onOpenChange(false);
      },
   });
   const engine = voicesQ.data?.engine;
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
               <DialogTitle>AI 음성 만들기</DialogTitle>
               <DialogDescription>대본을 음성으로 만듭니다. 만든 파일은 라이브러리에 들어가고 내레이션 트랙에 붙습니다.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
               <Label htmlFor="voice-text">읽을 내용 {script ? `(${script.label}${script.approved ? ' · 승인됨' : ''}에서 가져옴)` : ''}</Label>
               <Textarea id="voice-text" value={value} onChange={(e) => setText(e.target.value)} rows={6} maxLength={5000} placeholder="읽을 대본을 입력하세요" />
               <span className="text-meta text-text-muted">{value.length} / 5000자</span>
            </div>

            <section aria-label="이 PC 음성" className="flex flex-col gap-2 rounded-card border border-border-subtle p-3">
               <h3 className="text-body font-medium">이 PC 음성으로 만들기 · 무료, 외부 전송 없음</h3>
               {voicesQ.isPending ? (
                  <p className="text-meta text-text-muted">설치된 음성을 읽는 중…</p>
               ) : !engine || voices.length === 0 ? (
                  <p className="text-meta text-text-muted">이 PC에서 쓸 수 있는 음성이 없습니다. 아래 외부 서비스 방법을 쓰세요.</p>
               ) : (
                  <div className="flex flex-wrap items-end gap-2">
                     <div className="flex flex-col gap-1">
                        <Label htmlFor="voice-id" className="text-meta text-text-muted">
                           목소리 ({engine.label})
                        </Label>
                        <Select value={chosen} onValueChange={setVoiceId}>
                           <SelectTrigger id="voice-id" className="text-body h-8 w-64">
                              <SelectValue />
                           </SelectTrigger>
                           <SelectContent>
                              {voices.map((v) => (
                                 <SelectItem key={v.id} value={v.id}>
                                    {v.id} · {v.language}
                                 </SelectItem>
                              ))}
                           </SelectContent>
                        </Select>
                     </div>
                     <div className="flex flex-col gap-1">
                        <Label htmlFor="voice-rate" className="text-meta text-text-muted">
                           속도
                        </Label>
                        <Select value={String(rate)} onValueChange={(v) => setRate(Number(v))}>
                           <SelectTrigger id="voice-rate" className="text-body h-8 w-28">
                              <SelectValue />
                           </SelectTrigger>
                           <SelectContent>
                              {SPEEDS.map((s) => (
                                 <SelectItem key={s.value} value={String(s.value)}>
                                    {s.label}
                                 </SelectItem>
                              ))}
                           </SelectContent>
                        </Select>
                     </div>
                     <Button size="sm" disabled={!value.trim() || !chosen || make.isPending} onClick={() => make.mutate()}>
                        <Sparkles aria-hidden />
                        음성 만들기
                     </Button>
                  </div>
               )}
               {make.error && (
                  <p role="alert" className="text-meta text-danger">
                     {make.error instanceof ApiError ? make.error.message : '음성 만들기를 시작하지 못했습니다'}
                  </p>
               )}
            </section>

            <section aria-label="외부 음성 서비스" className="flex flex-col gap-2 rounded-card border border-border-subtle p-3">
               <h3 className="text-body font-medium">외부 AI 음성 서비스로 만들기 · 서비스 요금은 그 서비스에서</h3>
               <ol className="text-meta flex list-decimal flex-col gap-0.5 pl-4 text-text-secondary">
                  <li>대본을 복사해 ElevenLabs, Typecast, 클로바더빙 같은 서비스에서 음성을 만듭니다.</li>
                  <li>받은 파일을 허용 폴더에 저장하고 라이브러리로 가져옵니다.</li>
                  <li>권리 메모에 서비스 이름, 요금제, 상업 이용 조건을 적습니다(매니페스트에 남습니다).</li>
                  <li>여기서 "오디오 파일 넣기"로 내레이션에 붙입니다.</li>
               </ol>
               <div className="flex gap-2">
                  <Button size="xs" variant="outline" disabled={!value.trim()} onClick={() => copyText(value, '대본')}>
                     <ClipboardCopy aria-hidden />
                     대본 복사
                  </Button>
                  <Button size="xs" variant="outline" asChild>
                     <Link to="/library">라이브러리 열기</Link>
                  </Button>
               </div>
            </section>
            <DialogFooter>
               <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  닫기
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}

function VoiceJob({ job, onRetry, retrying }: { job: Job; onRetry: () => void; retrying: boolean }) {
   return (
      <div className="flex flex-col gap-1.5 rounded-card border border-border-subtle p-2">
         <div className="flex items-center gap-2">
            <StatusChip status={jobStatusChip(job.status)} />
            <span className="text-body">음성 합성</span>
            <span className="text-meta ml-auto text-text-muted">{formatTime(job.createdAt)}</span>
         </div>
         {ACTIVE_JOB.includes(job.status) && job.progress != null && <Progress value={Math.round(job.progress * 100)} aria-label="음성 합성 진행률" />}
         {job.error && <p className="text-meta break-words text-danger">{job.error}</p>}
         {['failed', 'canceled', 'interrupted'].includes(job.status) && (
            <Button size="xs" variant="outline" className="self-start" onClick={onRetry} disabled={retrying}>
               <RotateCcw aria-hidden />
               다시 시도
            </Button>
         )}
      </div>
   );
}

/**
 * Sound (M3d): the clips' own sound level, narration (recorded file, outside voice service, or this PC's voices) and
 * background music, placed on the edit's output timeline. Music is lowered under narration when ducking is on.
 * Saved with the next edit version like clips and captions.
 */
export function AudioPanel({
   projectId,
   audio,
   onChange,
   mix,
   onMixChange,
   total,
   assets,
   linked,
   voiceJobs,
}: {
   projectId: string;
   audio: AudioTrack[];
   onChange: (a: AudioTrack[]) => void;
   mix: AudioMix;
   onMixChange: (m: AudioMix) => void;
   total: number;
   assets: Asset[];
   linked: Set<string>;
   voiceJobs: Job[];
}) {
   const qc = useQueryClient();
   const [picking, setPicking] = useState<AudioRole | null>(null);
   const [voiceOpen, setVoiceOpen] = useState(false);
   const [waiting, setWaiting] = useState<string | null>(null);
   const byId = new Map(assets.map((a) => [a.id, a]));
   const retry = useMutation({ mutationFn: (id: string) => api.retryJob(id), onSuccess: (r) => (setWaiting(r.id), qc.invalidateQueries({ queryKey: ['renders', projectId] })) });

   // When the narration this screen asked for is ready, put it on the narration track.
   const done = voiceJobs.find((j) => j.id === waiting && j.status === 'succeeded');
   const doneAsset = done && byId.get((done.output as { assetId: string }).assetId);
   useEffect(() => {
      if (!done) return;
      if (!doneAsset) {
         void qc.invalidateQueries({ queryKey: ['assets'] });
         void qc.invalidateQueries({ queryKey: ['project', projectId] });
         return;
      }
      onChange([...audio, trackFor(doneAsset, 'voice', audio, total)]);
      setWaiting(null);
   }, [done, doneAsset, audio, total, onChange, qc, projectId]);

   const update = (i: number, t: AudioTrack) => onChange(audio.map((x, j) => (j === i ? t : x)));
   const latestVoiceJob = voiceJobs[0];
   const showJob = latestVoiceJob && (latestVoiceJob.status !== 'succeeded' || latestVoiceJob.id === waiting);
   const levelKnown = ORIGINAL_LEVELS.some((l) => l.value === mix.originalGainDb);
   const hasVoice = audio.some((t) => t.role === 'voice');
   const hasMusic = audio.some((t) => t.role === 'music');

   const list = (role: AudioRole) => {
      const items = audio.map((t, i) => ({ t, i })).filter(({ t }) => t.role === role);
      if (items.length === 0) return null;
      return (
         <ol aria-label={`${ROLE[role].label} 목록`} className="flex flex-col gap-2">
            {items.map(({ t, i }, k) => {
               const a = byId.get(t.assetId);
               const no = String(k + 1).padStart(2, '0');
               const problem = audioProblem(t, a, total);
               const name = `${ROLE[role].label} ${no}`;
               return (
                  <li key={t.id} className="flex flex-col gap-1">
                     <div className="flex items-end gap-2">
                        <div className="flex w-44 min-w-0 shrink-0 flex-col gap-0.5 pb-1">
                           <span className="text-body truncate" title={a?.name}>
                              {a?.name ?? '알 수 없는 에셋'}
                           </span>
                           {role === 'music' && a && !a.rights.trim() && <span className="text-meta text-warning">권리 메모 없음 · 라이브러리에서 출처·라이선스를 적으세요</span>}
                        </div>
                        <SecField id={`as-${t.id}`} label="편집 위치(초)" value={t.startSec} onChange={(n) => update(i, { ...t, startSec: n })} />
                        <SecField id={`ai-${t.id}`} label="원본 시작" value={t.inSec} onChange={(n) => update(i, { ...t, inSec: n })} />
                        <SecField id={`ao-${t.id}`} label="원본 끝" value={t.outSec} onChange={(n) => update(i, { ...t, outSec: n })} />
                        <SecField id={`ag-${t.id}`} label="볼륨(dB)" value={t.gainDb} min={-30} step={1} width="w-16" onChange={(n) => update(i, { ...t, gainDb: Math.max(-30, Math.min(12, Math.round(n))) })} />
                        <Button size="icon" variant="ghost" className="ml-auto size-7" aria-label={`${name} 빼기`} onClick={() => onChange(audio.filter((_, j) => j !== i))}>
                           <Trash2 aria-hidden />
                        </Button>
                     </div>
                     {problem && (
                        <p className="text-meta text-danger" role="alert">
                           {name}: {problem}
                        </p>
                     )}
                  </li>
               );
            })}
         </ol>
      );
   };

   return (
      <section aria-label="소리" className="flex flex-col gap-3 rounded-card border border-border-subtle p-3">
         <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-section">소리</h2>
            <div className="ml-auto flex items-center gap-2">
               <Label htmlFor="original-level" className="text-meta text-text-muted">
                  클립 원래 소리
               </Label>
               <Select value={String(mix.originalGainDb)} onValueChange={(v) => onMixChange({ ...mix, originalGainDb: Number(v) })}>
                  <SelectTrigger id="original-level" className="text-body h-7 w-auto gap-1.5">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {!levelKnown && <SelectItem value={String(mix.originalGainDb)}>{mix.originalGainDb}dB</SelectItem>}
                     {ORIGINAL_LEVELS.map((l) => (
                        <SelectItem key={l.value} value={String(l.value)}>
                           {l.label}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
            </div>
         </div>

         <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
               <Mic aria-hidden className="size-4 text-text-muted" />
               <h3 className="text-body font-medium">내레이션</h3>
               <div className="ml-auto flex gap-2">
                  <Button size="xs" variant="outline" onClick={() => setPicking('voice')}>
                     <FileAudio aria-hidden />
                     {ROLE.voice.add}
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => setVoiceOpen(true)}>
                     <Sparkles aria-hidden />
                     AI 음성 만들기
                  </Button>
               </div>
            </div>
            {showJob && <VoiceJob job={latestVoiceJob} onRetry={() => retry.mutate(latestVoiceJob.id)} retrying={retry.isPending} />}
            {list('voice') ?? <p className="text-meta text-text-muted">녹음한 파일을 넣거나 대본으로 AI 음성을 만드세요.</p>}
         </div>

         <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
               <Music aria-hidden className="size-4 text-text-muted" />
               <h3 className="text-body font-medium">배경음악</h3>
               <Button size="xs" variant="outline" className="ml-auto" onClick={() => setPicking('music')}>
                  <Music aria-hidden />
                  {ROLE.music.add}
               </Button>
            </div>
            {list('music') ?? <p className="text-meta text-text-muted">무료 음원(YouTube 오디오 보관함, Pixabay Music 등)도 파일로 받아 라이브러리에 가져온 뒤 넣습니다.</p>}
            <div className="flex items-center gap-2">
               <Checkbox id="ducking" checked={mix.ducking} disabled={!(hasVoice && hasMusic)} onCheckedChange={(v) => onMixChange({ ...mix, ducking: v === true })} />
               <Label htmlFor="ducking" className="text-body">
                  내레이션이 나올 때 음악 줄이기
               </Label>
            </div>
         </div>

         <AudioSourceDialog
            role={picking ?? 'voice'}
            open={picking !== null}
            onOpenChange={(o) => !o && setPicking(null)}
            assets={assets}
            linked={linked}
            onPick={(a) => {
               if (picking) onChange([...audio, trackFor(a, picking, audio, total)]);
               setPicking(null);
            }}
         />
         <VoiceDialog
            projectId={projectId}
            open={voiceOpen}
            onOpenChange={setVoiceOpen}
            onStarted={(id) => {
               setWaiting(id);
               void qc.invalidateQueries({ queryKey: ['renders', projectId] });
            }}
         />
      </section>
   );
}
