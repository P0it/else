import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, Save, Sparkles } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Textarea } from '@/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { PendingAction } from '@/patterns/PendingAction';
import { ServerError } from '@/patterns/ServerError';
import { copyText } from '@/lib/clipboard';
import { api, type Hook, type Project } from '@/lib/api';
import { DirectorDraftButton, DirectorReview } from '@/features/project/DirectorDraft';

const SLOTS: Hook['id'][] = ['A', 'B', 'C'];

function Hooks({ project }: { project: Project }) {
   const qc = useQueryClient();
   const initial = SLOTS.map((id) => project.hooks.find((h) => h.id === id)?.text ?? '');
   const [texts, setTexts] = useState(initial);
   useEffect(() => setTexts(SLOTS.map((id) => project.hooks.find((h) => h.id === id)?.text ?? '')), [project.hooks]);
   const dirty = texts.some((t, i) => t !== initial[i]);
   const save = useMutation({
      mutationFn: () => api.updateProject(project.id, { hooks: SLOTS.map((id, i) => ({ id, text: texts[i] })).filter((h) => h.text.trim()) }),
      onSuccess: (p) => qc.setQueryData(['project', project.id], p),
   });
   return (
      <aside aria-label="훅 후보" className="flex flex-col gap-2">
         <h3 className="text-body-lg font-medium">훅 후보 A / B / C</h3>
         {SLOTS.map((id, i) => (
            <div key={id} className="flex items-center gap-2">
               <Label htmlFor={`hook-${id}`} className="text-mono w-4 text-text-muted">
                  {id}
               </Label>
               <Input id={`hook-${id}`} value={texts[i]} onChange={(e) => setTexts((t) => t.map((x, j) => (j === i ? e.target.value : x)))} className="h-8" />
            </div>
         ))}
         <div className="flex gap-2">
            <Button size="xs" variant="secondary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>
               <Save aria-hidden />
               {dirty ? '훅 저장' : '저장됨'}
            </Button>
            <PendingAction label="훅 변형 만들기" milestone="P1" icon={Sparkles} />
         </div>
      </aside>
   );
}

export function ScriptStage({ project }: { project: Project }) {
   const qc = useQueryClient();
   const q = useQuery({ queryKey: ['scripts', project.id], queryFn: () => api.scripts(project.id) });
   const versions = q.data?.versions ?? [];
   const approved = versions.find((v) => v.approved);
   const [versionId, setVersionId] = useState<string | null>(null);
   const current = versions.find((v) => v.id === versionId) ?? approved ?? versions[0];
   const [text, setText] = useState('');
   const [note, setNote] = useState('');
   useEffect(() => {
      setText(current?.text ?? '');
      setNote('');
   }, [current?.id, current?.text]);
   const dirty = text !== (current?.text ?? '');
   const invalidate = () => qc.invalidateQueries({ queryKey: ['scripts', project.id] });
   const saveNew = useMutation({
      mutationFn: () => api.createScript(project.id, { text, note: note.trim() || undefined, parentId: current?.id }),
      onSuccess: (v) => {
         invalidate();
         setVersionId(v.id);
      },
   });
   const approve = useMutation({ mutationFn: (id: string) => api.approveScript(id), onSuccess: invalidate });

   if (q.isError) return <ServerError error={q.error} onRetry={() => q.refetch()} />;

   return (
      <div className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_280px] gap-6 px-8 py-6">
         <section aria-label="스크립트 본문" className="flex min-w-0 flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
               <h2 className="text-section">스크립트</h2>
               {versions.length > 0 && current && (
                  <Select value={current.id} onValueChange={setVersionId}>
                     <SelectTrigger aria-label="스크립트 버전" className="text-body h-7 w-auto gap-1.5">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {versions.map((v) => (
                           <SelectItem key={v.id} value={v.id}>
                              {v.label}
                              {v.approved ? ' · 승인됨' : ''}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               )}
               {current?.approved && (
                  <span className="text-meta inline-flex items-center gap-1 text-success">
                     <CheckCircle2 className="size-3.5" aria-hidden />
                     승인된 버전
                  </span>
               )}
               <div className="ml-auto flex gap-2">
                  {current && (
                     <Button size="xs" variant="outline" onClick={() => copyText(current.text, `스크립트 ${current.label}`)}>
                        <Copy aria-hidden />
                        복사
                     </Button>
                  )}
                  {current && !current.approved && !dirty && (
                     <Button size="xs" variant="outline" onClick={() => approve.mutate(current.id)} disabled={approve.isPending}>
                        <CheckCircle2 aria-hidden />
                        이 버전 승인
                     </Button>
                  )}
               </div>
            </div>
            <p className="text-meta text-text-muted">
               {versions.length === 0
                  ? '첫 버전을 작성하세요. 저장할 때마다 새 버전이 쌓이고 이전 버전은 바뀌지 않습니다.'
                  : `${current?.note ? `${current.note}. ` : ''}수정 내용은 새 버전으로 저장됩니다. 승인된 버전은 그대로 유지됩니다.`}
            </p>
            <Textarea aria-label="스크립트 내용" value={text} onChange={(e) => setText(e.target.value)} rows={14} className="text-body font-sans" />
            <div className="flex items-center gap-2">
               <Input aria-label="버전 메모" value={note} onChange={(e) => setNote(e.target.value)} placeholder="버전 메모 (선택)" className="h-8 max-w-xs" />
               <Button size="sm" variant="secondary" disabled={!text.trim() || (!dirty && versions.length > 0) || saveNew.isPending} onClick={() => saveNew.mutate()}>
                  <Save aria-hidden />새 버전으로 저장
               </Button>
               <DirectorDraftButton projectId={project.id} />
            </div>
            <DirectorReview projectId={project.id} />
         </section>
         <Hooks project={project} />
      </div>
   );
}
