import { useMemo, useState } from 'react';
import { FolderPlus, SearchX } from 'lucide-react';
import { Button } from '@/ui/button';
import { PageHeader } from '@/layouts/PageHeader';
import { DemoBadge } from '@/patterns/DemoBadge';
import { PendingAction } from '@/patterns/PendingAction';
import { FilterBar } from '@/patterns/FilterBar';
import { ProjectRow } from '@/patterns/ProjectRow';
import { EmptyState } from '@/patterns/EmptyState';
import { MODE_LABELS, PROJECTS, STAGE_LABELS } from '@/features/fixtures';

export function ProjectsPage() {
   const [search, setSearch] = useState('');
   const [stage, setStage] = useState('all');
   const [mode, setMode] = useState('all');
   const reset = () => {
      setSearch('');
      setStage('all');
      setMode('all');
   };
   const visible = useMemo(() => {
      const q = search.trim().toLowerCase();
      return [...PROJECTS]
         .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
         .filter((p) => stage === 'all' || p.stage === stage)
         .filter((p) => mode === 'all' || p.mode === mode)
         .filter((p) => !q || p.title.toLowerCase().includes(q));
   }, [search, stage, mode]);

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader
            title="프로젝트"
            count={PROJECTS.length}
            actions={
               <>
                  <PendingAction label="새 프로젝트" milestone="M2" icon={FolderPlus} />
                  <DemoBadge />
               </>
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
            {visible.length === 0 ? (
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
                  <div
                     aria-hidden
                     className="text-meta grid grid-cols-[112px_minmax(0,1fr)_140px_120px_110px_20px] gap-4 border-b border-border-subtle px-3 pb-2 text-text-muted"
                  >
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
                           thumb={p.thumb}
                           ratio={p.ratio}
                           mode={MODE_LABELS[p.mode]}
                           stage={STAGE_LABELS[p.stage]}
                           format={p.format}
                           updatedAt={p.updatedAt}
                        />
                     </div>
                  ))}
               </div>
            )}
         </div>
      </div>
   );
}
