import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderKanban, FolderPlus, SearchX } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { PageHeader } from '@/layouts/PageHeader';
import { FilterBar } from '@/patterns/FilterBar';
import { ProjectRow } from '@/patterns/ProjectRow';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, assetThumbUrl, type ProjectMode } from '@/lib/api';
import { MODE_LABELS, STAGE_LABELS } from '@/features/labels';

export function NewProjectDialog({ open, onOpenChange, defaultMode = 'idea' }: { open: boolean; onOpenChange: (v: boolean) => void; defaultMode?: ProjectMode }) {
   const qc = useQueryClient();
   const navigate = useNavigate();
   const [title, setTitle] = useState('');
   const [mode, setMode] = useState<ProjectMode>(defaultMode);
   const create = useMutation({
      mutationFn: () => api.createProject({ title: title.trim(), mode }),
      onSuccess: (p) => {
         qc.invalidateQueries({ queryKey: ['projects'] });
         setTitle('');
         onOpenChange(false);
         navigate(`/projects/${p.id}/${p.stage}`);
      },
   });
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>새 프로젝트</DialogTitle>
               <DialogDescription>제목과 시작 방식을 정하면 브리프부터 작성합니다.</DialogDescription>
            </DialogHeader>
            <form
               className="flex flex-col gap-3"
               onSubmit={(e) => {
                  e.preventDefault();
                  if (title.trim()) create.mutate();
               }}
            >
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-project-title">프로젝트 제목</Label>
                  <Input id="new-project-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-project-mode">시작 방식</Label>
                  <Select value={mode} onValueChange={(v) => setMode(v as ProjectMode)}>
                     <SelectTrigger id="new-project-mode" className="w-full">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="idea">{MODE_LABELS.idea}</SelectItem>
                        <SelectItem value="raw">{MODE_LABELS.raw}</SelectItem>
                     </SelectContent>
                  </Select>
                  <p className="text-meta text-text-muted">
                     {mode === 'raw' ? '찍어 둔 영상으로 바로 편집 단계에서 시작합니다. 브리프는 나중에 써도 됩니다.' : '브리프 → 스크립트 → 스토리보드 순서로 시작합니다.'}
                  </p>
               </div>
               {create.isError && <p className="text-meta text-danger">만들지 못했습니다: {String(create.error)}</p>}
               <DialogFooter>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                     취소
                  </Button>
                  <Button type="submit" size="sm" disabled={!title.trim() || create.isPending}>
                     만들기
                  </Button>
               </DialogFooter>
            </form>
         </DialogContent>
      </Dialog>
   );
}

export function ProjectsPage() {
   const q = useQuery({ queryKey: ['projects'], queryFn: api.projects });
   const projects = useMemo(() => q.data?.projects ?? [], [q.data]);
   const [search, setSearch] = useState('');
   const [stage, setStage] = useState('all');
   const [mode, setMode] = useState('all');
   const [creating, setCreating] = useState(false);
   const reset = () => {
      setSearch('');
      setStage('all');
      setMode('all');
   };
   const visible = useMemo(() => {
      const s = search.trim().toLowerCase();
      return projects
         .filter((p) => stage === 'all' || p.stage === stage)
         .filter((p) => mode === 'all' || p.mode === mode)
         .filter((p) => !s || p.title.toLowerCase().includes(s));
   }, [projects, search, stage, mode]);

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader
            title="프로젝트"
            count={q.data ? projects.length : undefined}
            actions={
               <Button size="xs" variant="secondary" onClick={() => setCreating(true)} disabled={q.isError}>
                  <FolderPlus aria-hidden />새 프로젝트
               </Button>
            }
            options={
               <FilterBar
                  search={search}
                  onSearch={setSearch}
                  searchLabel="프로젝트 검색"
                  resultCount={visible.length}
                  onReset={reset}
                  filters={[
                     {
                        id: 'stage',
                        label: '단계',
                        value: stage,
                        onChange: setStage,
                        options: [{ value: 'all', label: '모든 단계' }, ...Object.entries(STAGE_LABELS).map(([value, label]) => ({ value, label }))],
                     },
                     {
                        id: 'mode',
                        label: '모드',
                        value: mode,
                        onChange: setMode,
                        options: [{ value: 'all', label: '모든 모드' }, ...Object.entries(MODE_LABELS).map(([value, label]) => ({ value, label }))],
                     },
                  ]}
               />
            }
         />
         <div className="min-h-0 flex-1 overflow-auto px-4 py-3">
            {q.isError ? (
               <ServerError error={q.error} onRetry={() => q.refetch()} />
            ) : q.isPending ? null : projects.length === 0 ? (
               <EmptyState
                  icon={FolderKanban}
                  title="아직 프로젝트가 없습니다"
                  description="레이더의 아이디어를 프로젝트로 전환하거나 새로 만드세요."
                  action={
                     <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
                        <FolderPlus aria-hidden />새 프로젝트
                     </Button>
                  }
               />
            ) : visible.length === 0 ? (
               <EmptyState
                  icon={SearchX}
                  title="조건에 맞는 프로젝트가 없습니다"
                  action={
                     <Button size="sm" variant="secondary" onClick={reset}>
                        필터 초기화
                     </Button>
                  }
               />
            ) : (
               <div role="list" aria-label="프로젝트 목록" className="flex flex-col">
                  <div aria-hidden className="text-meta grid grid-cols-[112px_minmax(0,1fr)_140px_120px_110px_20px] gap-4 border-b border-border-subtle px-3 pb-2 text-text-muted">
                     <span />
                     <span>제목</span>
                     <span>모드</span>
                     <span>단계</span>
                     <span>수정일</span>
                     <span />
                  </div>
                  {visible.map((p) => (
                     <div role="listitem" key={p.id}>
                        <ProjectRow
                           to={`/projects/${p.id}/${p.stage}`}
                           title={p.title}
                           thumb={p.coverAssetId ? assetThumbUrl(p.coverAssetId) : ''}
                           ratio="16/9"
                           mode={MODE_LABELS[p.mode]}
                           stage={STAGE_LABELS[p.stage]}
                           format={[p.format, `${p.shotCount}샷`].filter(Boolean).join(' · ')}
                           updatedAt={p.updatedAt.slice(0, 10)}
                        />
                     </div>
                  ))}
               </div>
            )}
         </div>
         <NewProjectDialog open={creating} onOpenChange={setCreating} />
      </div>
   );
}
