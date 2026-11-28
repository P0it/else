import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { Ban, Bookmark, ExternalLink, FolderOpen, FolderPlus, Pin, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import {
   AlertDialog,
   AlertDialogAction,
   AlertDialogCancel,
   AlertDialogContent,
   AlertDialogDescription,
   AlertDialogFooter,
   AlertDialogHeader,
   AlertDialogTitle,
} from '@/ui/alert-dialog';
import { MediaThumb } from '@/patterns/MediaThumb';
import { EvidenceRow } from '@/patterns/EvidenceRow';
import { api, ApiError, assetThumbUrl, type Idea, type IdeaPatch } from '@/lib/api';
import { LANE_LABELS, MEDIUM_LABELS } from '@/features/labels';
import { formatObserved } from '@/features/radar/format';
import { cn } from '@/lib/cn';

const toggleCls = (on: boolean) => cn(on && 'border-accent-primary text-accent-primary');

function SourceForm({ ideaId, onDone }: { ideaId: string; onDone: () => void }) {
   const qc = useQueryClient();
   const [title, setTitle] = useState('');
   const [url, setUrl] = useState('');
   const [provenance, setProvenance] = useState('수동 메모');
   const add = useMutation({
      mutationFn: () => api.addSource(ideaId, { title: title.trim(), url: url.trim(), provenance: provenance.trim(), observedAt: new Date().toISOString() }),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['ideas'] });
         onDone();
      },
   });
   const err = add.error instanceof ApiError ? (add.error.code === 'INVALID' ? 'http(s) 주소와 제목이 필요합니다.' : add.error.message) : null;
   return (
      <form
         className="flex flex-col gap-2 rounded-control border border-border-subtle p-3"
         onSubmit={(e) => {
            e.preventDefault();
            add.mutate();
         }}
      >
         <div className="flex flex-col gap-1">
            <Label htmlFor="src-title" className="text-meta">
               출처 제목
            </Label>
            <Input id="src-title" value={title} onChange={(e) => setTitle(e.target.value)} className="h-7" />
         </div>
         <div className="flex flex-col gap-1">
            <Label htmlFor="src-url" className="text-meta">
               URL
            </Label>
            <Input id="src-url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" className="text-mono h-7" />
         </div>
         <div className="flex flex-col gap-1">
            <Label htmlFor="src-prov" className="text-meta">
               출처 유형
            </Label>
            <Input id="src-prov" value={provenance} onChange={(e) => setProvenance(e.target.value)} className="h-7" />
         </div>
         <p className="text-meta text-text-muted">관찰 시각은 지금으로 기록됩니다. 수치는 확인한 값만 나중에 추가하세요.</p>
         {err && <p className="text-meta text-danger">{err}</p>}
         <div className="flex justify-end gap-2">
            <Button type="button" size="xs" variant="ghost" onClick={onDone}>
               취소
            </Button>
            <Button type="submit" size="xs" variant="secondary" disabled={!title.trim() || !url.trim() || add.isPending}>
               출처 추가
            </Button>
         </div>
      </form>
   );
}

export function IdeaInspector({ idea }: { idea: Idea }) {
   const qc = useQueryClient();
   const navigate = useNavigate();
   const [addingSource, setAddingSource] = useState(false);
   const [confirmDelete, setConfirmDelete] = useState(false);
   const remove = useMutation({
      mutationFn: () => api.deleteIdea(idea.id),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['ideas'] }),
   });
   const patch = useMutation({
      mutationFn: (p: IdeaPatch) => api.updateIdea(idea.id, p),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['ideas'] }),
   });
   const removeSource = useMutation({
      mutationFn: (id: string) => api.deleteSource(id),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['ideas'] }),
   });
   const promote = useMutation({
      mutationFn: () => api.promoteIdea(idea.id, 'idea'),
      onSuccess: (p) => {
         qc.invalidateQueries({ queryKey: ['ideas'] });
         qc.invalidateQueries({ queryKey: ['projects'] });
         navigate(`/projects/${p.id}/brief`);
      },
   });

   return (
      <div className="flex flex-col gap-4">
         <MediaThumb src={idea.coverAssetId ? assetThumbUrl(idea.coverAssetId) : undefined} ratio="16/9" alt={idea.title} />
         <div className="flex flex-col gap-1">
            <div className="text-meta flex items-center gap-2 text-text-muted">
               <span>{LANE_LABELS[idea.lane]}</span>·<span>{MEDIUM_LABELS[idea.medium]}</span>
            </div>
            {idea.why ? <p className="text-body text-text-secondary">{idea.why}</p> : <p className="text-body text-text-muted">왜 흥미로운지 아직 적지 않았습니다.</p>}
         </div>

         <div className="flex flex-wrap gap-1.5">
            <Button size="xs" variant="outline" className={toggleCls(idea.status === 'saved')} aria-pressed={idea.status === 'saved'} onClick={() => patch.mutate({ status: idea.status === 'saved' ? 'new' : 'saved' })}>
               <Bookmark aria-hidden />
               저장
            </Button>
            <Button size="xs" variant="outline" className={toggleCls(idea.pinned)} aria-pressed={idea.pinned} onClick={() => patch.mutate({ pinned: !idea.pinned })}>
               <Pin aria-hidden />
               고정
            </Button>
            <Button size="xs" variant="outline" className={toggleCls(idea.status === 'rejected')} aria-pressed={idea.status === 'rejected'} onClick={() => patch.mutate({ status: idea.status === 'rejected' ? 'new' : 'rejected' })}>
               <Ban aria-hidden />
               보류
            </Button>
            {idea.projectId ? (
               <Button size="xs" variant="secondary" onClick={() => navigate(`/projects/${idea.projectId}/brief`)}>
                  <FolderOpen aria-hidden />
                  프로젝트 열기
               </Button>
            ) : (
               <Button size="xs" variant="secondary" onClick={() => promote.mutate()} disabled={promote.isPending}>
                  <FolderPlus aria-hidden />
                  프로젝트로 전환
               </Button>
            )}
         </div>

         <section aria-labelledby="ev-title" className="flex flex-col">
            <h3 id="ev-title" className="text-meta font-medium text-text-secondary">
               근거 — 신호와 수요는 분리해서 기록
            </h3>
            <div className="divide-y divide-border-subtle">
               <EvidenceRow label="관찰 신호" value={idea.signal ?? undefined} />
               <EvidenceRow label="시청자 욕구 가설" value={idea.audienceHypothesis ?? undefined} />
               <EvidenceRow label="수요·지불 증거" value={idea.commercialEvidence ?? undefined} />
               <EvidenceRow label="오리지널리티" value={idea.originality || undefined} />
            </div>
         </section>

         {idea.alternatives.length > 0 && (
            <section aria-labelledby="alt-title" className="flex flex-col gap-1.5">
               <h3 id="alt-title" className="text-meta font-medium text-text-secondary">
                  다르게 만들기
               </h3>
               <ul className="flex flex-col gap-1">
                  {idea.alternatives.map((a) => (
                     <li key={a} className="text-body rounded-control bg-surface-raised px-2 py-1.5">
                        {a}
                     </li>
                  ))}
               </ul>
            </section>
         )}

         <section aria-labelledby="src-title" className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
               <h3 id="src-title" className="text-meta font-medium text-text-secondary">
                  출처 {idea.sources.length}
               </h3>
               {!addingSource && (
                  <Button size="xxs" variant="ghost" onClick={() => setAddingSource(true)}>
                     <Plus aria-hidden />
                     출처 추가
                  </Button>
               )}
            </div>
            {addingSource && <SourceForm ideaId={idea.id} onDone={() => setAddingSource(false)} />}
            {idea.sources.length === 0 && !addingSource ? (
               <p className="text-body text-text-muted">연결된 출처 없음 — 개인 아이디어</p>
            ) : (
               <ul className="flex flex-col gap-2">
                  {idea.sources.map((s) => (
                     <li key={s.id} className="flex flex-col gap-0.5 rounded-control border border-border-subtle p-2">
                        <div className="flex items-start justify-between gap-2">
                           <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-body inline-flex min-w-0 items-center gap-1 font-medium text-text-primary underline-offset-4 hover:underline">
                              <span className="truncate">{s.title}</span>
                              <ExternalLink className="size-3 shrink-0 text-text-muted" aria-hidden />
                           </a>
                           <Button variant="ghost" size="icon" className="size-6 shrink-0" aria-label={`${s.title} 출처 삭제`} onClick={() => removeSource.mutate(s.id)}>
                              <X aria-hidden />
                           </Button>
                        </div>
                        <span className="text-mono truncate text-text-muted" title={s.url}>
                           {s.url}
                        </span>
                        <span className="text-meta text-text-muted">
                           관찰 {formatObserved(s.observedAt)} · {s.provenance}
                           {s.metric ? ` · ${s.metric.label} ${s.metric.value ?? '알 수 없음'}${s.metric.value !== null && s.metric.unit ? ` ${s.metric.unit}` : ''}` : ''}
                        </span>
                     </li>
                  ))}
               </ul>
            )}
         </section>

         <div className="border-t border-border-subtle pt-3">
            <Button size="xs" variant="ghost" className="text-text-secondary" onClick={() => setConfirmDelete(true)}>
               <Trash2 aria-hidden />
               아이디어 삭제
            </Button>
         </div>

         <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>아이디어를 삭제할까요?</AlertDialogTitle>
                  <AlertDialogDescription>
                     {idea.title} — 아이디어와 출처 기록을 지웁니다.{idea.projectId ? ' 이미 만든 프로젝트는 그대로 남습니다.' : ''}
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()}>삭제</AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
