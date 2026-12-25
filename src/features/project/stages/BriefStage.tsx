import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, FileJson, Link2Off, Save } from 'lucide-react';
import { Button } from '@/ui/button';
import { Label } from '@/ui/label';
import { Textarea } from '@/ui/textarea';
import { Input } from '@/ui/input';
import { MediaThumb } from '@/patterns/MediaThumb';
import { copyText } from '@/lib/clipboard';
import { api, assetThumbUrl, type Brief, type Project } from '@/lib/api';
import { BRIEF_FIELDS } from '@/features/labels';

function briefMarkdown(p: Project, b: Brief) {
   const lines = BRIEF_FIELDS.map(([k, label]) => `- ${label}: ${b[k] ?? ''}`);
   return `# ${p.title}\n\n${lines.join('\n')}\n`;
}

function LinkedAssets({ project }: { project: Project }) {
   const qc = useQueryClient();
   const assets = useQuery({ queryKey: ['assets'], queryFn: api.assets, enabled: project.assets.length > 0 });
   const unlink = useMutation({
      mutationFn: (assetId: string) => api.unlinkAsset(project.id, assetId),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['project', project.id] }),
   });
   const byId = new Map((assets.data?.assets ?? []).map((a) => [a.id, a]));
   return (
      <section aria-labelledby="linked-title" className="flex flex-col gap-2">
         <h3 id="linked-title" className="text-body-lg font-medium">
            연결된 에셋 {project.assets.length}
         </h3>
         {project.assets.length === 0 ? (
            <p className="text-body text-text-muted">라이브러리의 에셋 상세에서 이 프로젝트에 연결할 수 있습니다.</p>
         ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-3">
               {project.assets.map(({ id, role }) => {
                  const a = byId.get(id);
                  return (
                     <li key={id} className="flex flex-col gap-1.5">
                        <MediaThumb src={a?.hasThumb ? assetThumbUrl(id) : undefined} ratio="16/9" alt={a?.name ?? id} status={a?.status === 'missing' ? 'missing' : 'ok'} />
                        <div className="flex items-center gap-1">
                           <span className="text-meta min-w-0 flex-1 truncate" title={a?.path}>
                              {a?.name ?? '…'} · {role}
                           </span>
                           <Button variant="ghost" size="icon" className="size-6" aria-label={`${a?.name ?? id} 연결 해제`} onClick={() => unlink.mutate(id)}>
                              <Link2Off aria-hidden />
                           </Button>
                        </div>
                     </li>
                  );
               })}
            </ul>
         )}
         {project.assets.length > 0 && <p className="text-meta text-text-muted">연결을 해제해도 라이브러리와 원본 파일은 그대로입니다.</p>}
      </section>
   );
}

export function BriefStage({ project }: { project: Project }) {
   const qc = useQueryClient();
   const [draft, setDraft] = useState<Brief>(project.brief);
   const [format, setFormat] = useState(project.format);
   const [nextStep, setNextStep] = useState(project.nextStep);
   useEffect(() => {
      setDraft(project.brief);
      setFormat(project.format);
      setNextStep(project.nextStep);
   }, [project.id, project.brief, project.format, project.nextStep]);
   const dirty = JSON.stringify(draft) !== JSON.stringify(project.brief) || format !== project.format || nextStep !== project.nextStep;
   const exportNow = useMutation({ mutationFn: () => api.exportProject(project.id) });
   const save = useMutation({
      mutationFn: () => api.updateProject(project.id, { brief: draft, format, nextStep }),
      onSuccess: (p) => {
         qc.setQueryData(['project', project.id], p);
         qc.invalidateQueries({ queryKey: ['projects'] });
      },
   });

   return (
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-8 py-6">
         <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
               e.preventDefault();
               save.mutate();
            }}
         >
            <div className="flex items-center justify-between gap-2">
               <h2 className="text-section">브리프</h2>
               <div className="flex gap-2">
                  <Button type="button" size="xs" variant="outline" onClick={() => copyText(briefMarkdown(project, draft), '브리프 Markdown')}>
                     <Copy aria-hidden />
                     Markdown 복사
                  </Button>
                  <Button type="button" size="xs" variant="outline" onClick={() => exportNow.mutate()} disabled={exportNow.isPending || dirty} title={dirty ? '저장한 뒤 내보낼 수 있습니다' : undefined}>
                     <FileJson aria-hidden />
                     내보내기
                  </Button>
                  <Button type="submit" size="xs" variant="secondary" disabled={!dirty || save.isPending}>
                     <Save aria-hidden />
                     {save.isPending ? '저장 중' : dirty ? '저장' : '저장됨'}
                  </Button>
               </div>
            </div>
            {save.isError && <p className="text-meta text-danger">저장하지 못했습니다: {String(save.error)}</p>}
            {exportNow.isSuccess && (
               <p role="status" className="text-meta text-text-secondary">
                  내보냈습니다: <span className="text-mono break-all">{exportNow.data.folder}</span> (brief.md, prompts.md, project.json)
               </p>
            )}
            {exportNow.isError && <p className="text-meta text-danger">내보내지 못했습니다: {String(exportNow.error)}</p>}
            <div className="grid grid-cols-2 gap-3">
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="p-format">포맷 요약</Label>
                  <Input id="p-format" value={format} onChange={(e) => setFormat(e.target.value)} placeholder="예: 16:9 · 60초" className="h-8" />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="p-next">다음 할 일</Label>
                  <Input id="p-next" value={nextStep} onChange={(e) => setNextStep(e.target.value)} className="h-8" />
               </div>
            </div>
            <div className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
               {BRIEF_FIELDS.map(([key, label]) => (
                  <div key={key} className="grid grid-cols-[96px_minmax(0,1fr)] items-start gap-3">
                     <Label htmlFor={`brief-${key}`} className="text-meta pt-2 text-text-muted">
                        {label}
                     </Label>
                     <Textarea id={`brief-${key}`} value={draft[key] ?? ''} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} rows={key === 'reference' ? 6 : key === 'audience' || key === 'boundaries' ? 2 : 1} className="text-body min-h-9" />
                  </div>
               ))}
            </div>
         </form>
         <LinkedAssets project={project} />
      </div>
   );
}
