import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Lightbulb, Pin, Plus, Radar, SearchX } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Textarea } from '@/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { PageHeader } from '@/layouts/PageHeader';
import { WorkspaceTabList, WorkspaceTabPanel, WorkspaceTabs } from '@/layouts/WorkspaceTabs';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { MediaCard } from '@/patterns/MediaCard';
import { FilterBar } from '@/patterns/FilterBar';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { useMediaQuery } from '@/lib/use-media-query';
import { api, assetThumbUrl, type IdeaLane } from '@/lib/api';
import { IDEA_STATUS_LABELS, LANE_LABELS, MEDIUM_LABELS } from '@/features/labels';
import { IdeaInspector } from '@/features/radar/IdeaInspector';
import { ScoutPanel } from '@/features/radar/ScoutPanel';
import { FeedPanel } from '@/features/radar/FeedPanel';
import { cn } from '@/lib/cn';

const LANES: { value: 'all' | IdeaLane; label: string }[] = [
   { value: 'all', label: '전체' },
   { value: 'trend', label: LANE_LABELS.trend },
   { value: 'original', label: LANE_LABELS.original },
   { value: 'experimental', label: LANE_LABELS.experimental },
];
// The radar opens on the feed: things to look at first, no typing (owner feedback 2026-12-25).
// The old "근거" tab is gone: each idea's sources are in its inspector.
const TABS = [
   { value: 'feed', label: '피드' },
   { value: 'ideas', label: '아이디어' },
   { value: 'references', label: '담은 영상' },
];
const TAB_VALUES = new Set(TABS.map((t) => t.value));

export function RadarPage() {
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const ideasQ = useQuery({ queryKey: ['ideas'], queryFn: api.ideas });
   const ideas = useMemo(() => ideasQ.data?.ideas ?? [], [ideasQ.data]);
   const [params, setParams] = useSearchParams();
   const view = params.get('view');
   const tab = view && TAB_VALUES.has(view) ? view : 'feed';
   const setTab = (v: string) =>
      setParams(
         (p) => {
            const next = new URLSearchParams(p);
            if (v === 'feed') next.delete('view');
            else next.set('view', v);
            return next;
         },
         { replace: true }
      );
   const [lane, setLane] = useState<'all' | IdeaLane>('all');
   const [search, setSearch] = useState('');
   const [medium, setMedium] = useState('all');
   const [status, setStatus] = useState('all');
   const [selectedId, setSelectedId] = useState<string | null>(null);
   const [open, setOpen] = useState(false);
   const [creating, setCreating] = useState(false);

   const visible = useMemo(() => {
      const q = search.trim().toLowerCase();
      return ideas
         .filter((i) => lane === 'all' || i.lane === lane)
         .filter((i) => medium === 'all' || i.medium === medium)
         .filter((i) => status === 'all' || i.status === status)
         .filter((i) => !q || `${i.title} ${i.why} ${i.tags.join(' ')}`.toLowerCase().includes(q));
      // server orders pinned first, then most recently updated — never by popularity
   }, [ideas, lane, medium, status, search]);

   const effectiveId = selectedId ?? (wide ? visible[0]?.id : undefined) ?? null;
   const selected = ideas.find((i) => i.id === effectiveId);
   const inspectorOpen = selectedId ? open : wide && !!selected;
   const reset = () => {
      setSearch('');
      setMedium('all');
      setStatus('all');
      setLane('all');
   };
   const select = (id: string) => {
      setSelectedId(id);
      setOpen(true);
   };

   return (
      <WorkspaceTabs value={tab} onValueChange={setTab} className="h-full">
         <PageHeader
            title="크리에이티브 레이더"
            count={tab === 'ideas' && ideasQ.data ? ideas.length : undefined}
            actions={
               <Button size="xs" variant="secondary" onClick={() => setCreating(true)} disabled={ideasQ.isError}>
                  <Plus aria-hidden />새 아이디어
               </Button>
            }
            options={
               <>
                  <WorkspaceTabList tabs={TABS} label="레이더 보기" />
                  <div role="group" aria-label="레인" className={cn('flex items-center gap-1', tab !== 'ideas' && 'hidden')}>
                     {LANES.map((l) => (
                        <Button
                           key={l.value}
                           size="xs"
                           variant="ghost"
                           aria-pressed={lane === l.value}
                           onClick={() => setLane(l.value)}
                           className={cn('text-text-secondary', lane === l.value && 'bg-surface-selected text-text-primary')}
                        >
                           {l.label}
                        </Button>
                     ))}
                  </div>
               </>
            }
         />
         <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
               <WorkspaceTabPanel value="ideas" className="flex min-h-0 flex-1 flex-col">
                  <div className="border-b border-border-subtle px-4 py-2">
                     <FilterBar
                        search={search}
                        onSearch={setSearch}
                        searchLabel="아이디어 검색"
                        resultCount={visible.length}
                        onReset={reset}
                        filters={[
                           {
                              id: 'medium',
                              label: '형식',
                              value: medium,
                              onChange: setMedium,
                              options: [{ value: 'all', label: '모든 형식' }, ...Object.entries(MEDIUM_LABELS).map(([value, label]) => ({ value, label }))],
                           },
                           {
                              id: 'status',
                              label: '상태',
                              value: status,
                              onChange: setStatus,
                              options: [{ value: 'all', label: '모든 상태' }, ...Object.entries(IDEA_STATUS_LABELS).map(([value, label]) => ({ value, label }))],
                           },
                        ]}
                     />
                  </div>
                  <div className="min-h-0 flex-1 overflow-auto p-4">
                     {ideasQ.isError ? (
                        <ServerError error={ideasQ.error} onRetry={() => ideasQ.refetch()} />
                     ) : ideasQ.isPending ? null : ideas.length === 0 ? (
                        <EmptyState
                           icon={Radar}
                           title="아직 기록한 아이디어가 없습니다"
                           description="떠오른 생각, 본 영상, 관찰한 신호를 바로 적어두세요. 트렌드는 영감과 근거일 뿐 제작 지시가 아닙니다."
                           action={
                              <Button size="sm" variant="secondary" onClick={() => setCreating(true)}>
                                 <Plus aria-hidden />새 아이디어
                              </Button>
                           }
                        />
                     ) : visible.length === 0 ? (
                        <EmptyState
                           icon={SearchX}
                           title="조건에 맞는 아이디어가 없습니다"
                           description="필터를 바꾸거나 빈 아이디어에서 시작하세요."
                           action={
                              <Button size="sm" variant="secondary" onClick={reset}>
                                 필터 초기화
                              </Button>
                           }
                        />
                     ) : (
                        <div data-idea-grid className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                           {visible.map((i) => (
                              <MediaCard
                                 key={i.id}
                                 title={i.title}
                                 subtitle={i.why || undefined}
                                 thumb={{ src: i.coverAssetId ? assetThumbUrl(i.coverAssetId) : undefined, ratio: '16/9' }}
                                 selected={inspectorOpen && i.id === effectiveId}
                                 onSelect={() => select(i.id)}
                                 badges={i.pinned ? <Pin className="size-3.5 text-text-primary" aria-label="고정됨" /> : undefined}
                                 meta={
                                    <>
                                       <span>{LANE_LABELS[i.lane]}</span>
                                       <span aria-hidden>·</span>
                                       <span>{MEDIUM_LABELS[i.medium]}</span>
                                       <span aria-hidden>·</span>
                                       <span className={cn(i.status === 'saved' && 'text-accent-primary')}>{i.projectId ? '프로젝트 진행 중' : IDEA_STATUS_LABELS[i.status]}</span>
                                    </>
                                 }
                              />
                           ))}
                        </div>
                     )}
                  </div>
               </WorkspaceTabPanel>
               <WorkspaceTabPanel value="feed" className="min-h-0 flex-1 overflow-auto p-4">
                  <FeedPanel />
               </WorkspaceTabPanel>
               <WorkspaceTabPanel value="references" className="min-h-0 flex-1 overflow-auto p-4">
                  <ScoutPanel ideas={ideas} />
               </WorkspaceTabPanel>
            </div>
            {selected && tab === 'ideas' && (
               <Inspector
                  open={inspectorOpen}
                  onOpenChange={(o) => {
                     setSelectedId(selected.id);
                     setOpen(o);
                  }}
                  title={selected.title}
                  description="아이디어 상세"
               >
                  <IdeaInspector idea={selected} />
               </Inspector>
            )}
         </div>
         <NewIdeaDialog
            open={creating}
            onOpenChange={setCreating}
            onCreated={(id) => {
               reset();
               setTab('ideas');
               select(id);
            }}
         />
      </WorkspaceTabs>
   );
}

function NewIdeaDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (v: boolean) => void; onCreated: (id: string) => void }) {
   const qc = useQueryClient();
   const [title, setTitle] = useState('');
   const [why, setWhy] = useState('');
   const [lane, setLane] = useState<IdeaLane>('original');
   const create = useMutation({
      mutationFn: () => api.createIdea({ title: title.trim(), lane, why: why.trim() }),
      onSuccess: (idea) => {
         qc.invalidateQueries({ queryKey: ['ideas'] });
         setTitle('');
         setWhy('');
         onOpenChange(false);
         onCreated(idea.id);
      },
   });
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>새 아이디어</DialogTitle>
               <DialogDescription>네트워크 없이 바로 기록하고 로컬에 저장합니다.</DialogDescription>
            </DialogHeader>
            <form
               className="flex flex-col gap-3"
               onSubmit={(e) => {
                  e.preventDefault();
                  if (title.trim()) create.mutate();
               }}
            >
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-idea-title">아이디어 제목</Label>
                  <Input id="new-idea-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 버스 창문에 맺힌 빗방울" autoFocus />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-idea-why">왜 흥미로운가</Label>
                  <Textarea id="new-idea-why" value={why} onChange={(e) => setWhy(e.target.value)} rows={3} />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-idea-lane">레인</Label>
                  <Select value={lane} onValueChange={(v) => setLane(v as IdeaLane)}>
                     <SelectTrigger id="new-idea-lane" className="w-full">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {(Object.keys(LANE_LABELS) as IdeaLane[]).map((l) => (
                           <SelectItem key={l} value={l}>
                              {LANE_LABELS[l]}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               {create.isError && <p className="text-meta text-danger">저장하지 못했습니다: {String(create.error)}</p>}
               <DialogFooter>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                     취소
                  </Button>
                  <Button type="submit" size="sm" disabled={!title.trim() || create.isPending}>
                     <Lightbulb aria-hidden />
                     추가
                  </Button>
               </DialogFooter>
            </form>
         </DialogContent>
      </Dialog>
   );
}
