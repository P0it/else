import { useMemo, useState } from 'react';
import { Lightbulb, Pin, Plus, Rss, SearchX } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';
import { PageHeader } from '@/layouts/PageHeader';
import { WorkspaceTabList, WorkspaceTabPanel, WorkspaceTabs } from '@/layouts/WorkspaceTabs';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { MediaCard } from '@/patterns/MediaCard';
import { FilterBar } from '@/patterns/FilterBar';
import { EmptyState } from '@/patterns/EmptyState';
import { DemoBadge } from '@/patterns/DemoBadge';
import { PendingAction } from '@/patterns/PendingAction';
import { useMediaQuery } from '@/lib/use-media-query';
import { IDEAS, IDEA_STATUS_LABELS, LANE_LABELS, MEDIUM_LABELS, type Idea, type IdeaLane } from '@/features/fixtures';
import { IdeaInspector } from '@/features/radar/IdeaInspector';
import { formatObserved } from '@/features/radar/format';
import { cn } from '@/lib/cn';

const LANES: { value: 'all' | IdeaLane; label: string }[] = [
   { value: 'all', label: '전체' },
   { value: 'trend', label: LANE_LABELS.trend },
   { value: 'original', label: LANE_LABELS.original },
   { value: 'experimental', label: LANE_LABELS.experimental },
];

const TABS = [
   { value: 'inspiration', label: '영감' },
   { value: 'evidence', label: '근거' },
];

export function RadarPage() {
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const [ideas, setIdeas] = useState<Idea[]>(IDEAS);
   const [tab, setTab] = useState('inspiration');
   const [lane, setLane] = useState<'all' | IdeaLane>('all');
   const [search, setSearch] = useState('');
   const [medium, setMedium] = useState('all');
   const [status, setStatus] = useState('all');
   const [selectedId, setSelectedId] = useState<string>(IDEAS[0].id);
   const [inspectorOpen, setInspectorOpen] = useState(wide);
   const [creating, setCreating] = useState(false);

   const visible = useMemo(() => {
      const q = search.trim().toLowerCase();
      return ideas
         .filter((i) => lane === 'all' || i.lane === lane)
         .filter((i) => medium === 'all' || i.medium === medium)
         .filter((i) => status === 'all' || i.status === status)
         .filter((i) => !q || `${i.title} ${i.whyInteresting} ${i.tags.join(' ')}`.toLowerCase().includes(q))
         .sort((a, b) => Number(b.pinned) - Number(a.pinned)); // pin first; never ranked by popularity
   }, [ideas, lane, medium, status, search]);

   const selected = ideas.find((i) => i.id === selectedId);
   const update = (id: string, fn: (i: Idea) => Idea) => setIdeas((list) => list.map((i) => (i.id === id ? fn(i) : i)));
   const reset = () => {
      setSearch('');
      setMedium('all');
      setStatus('all');
      setLane('all');
   };

   return (
      <WorkspaceTabs value={tab} onValueChange={setTab} className="h-full">
         <PageHeader
            title="크리에이티브 레이더"
            count={ideas.length}
            actions={
               <>
                  <PendingAction label="소스 추가" milestone="M2" icon={Rss} />
                  <Button size="xs" variant="secondary" onClick={() => setCreating(true)}>
                     <Plus aria-hidden />새 아이디어
                  </Button>
                  <DemoBadge />
               </>
            }
            options={
               <>
                  <WorkspaceTabList tabs={TABS} label="레이더 보기" />
                  <div role="group" aria-label="레인" className="flex items-center gap-1">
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
               <WorkspaceTabPanel value="inspiration" className="flex min-h-0 flex-1 flex-col">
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
                     {visible.length === 0 ? (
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
                                 subtitle={i.whyInteresting}
                                 thumb={{ src: i.thumb, ratio: i.ratio }}
                                 selected={inspectorOpen && i.id === selectedId}
                                 onSelect={() => {
                                    setSelectedId(i.id);
                                    setInspectorOpen(true);
                                 }}
                                 badges={i.pinned ? <Pin className="size-3.5 text-text-primary" aria-label="고정됨" /> : undefined}
                                 meta={
                                    <>
                                       <span>{LANE_LABELS[i.lane]}</span>
                                       <span aria-hidden>·</span>
                                       <span>{MEDIUM_LABELS[i.medium]}</span>
                                       <span aria-hidden>·</span>
                                       <span className={cn(i.status === 'saved' && 'text-accent-primary')}>{IDEA_STATUS_LABELS[i.status]}</span>
                                    </>
                                 }
                              />
                           ))}
                        </div>
                     )}
                  </div>
               </WorkspaceTabPanel>
               <WorkspaceTabPanel value="evidence" className="min-h-0 flex-1 overflow-auto p-4">
                  <p className="text-body mb-3 text-text-secondary">
                     모든 출처는 URL, 관찰 시각, 단위, 출처 유형을 함께 기록합니다. 값이 없으면 알 수 없음으로 둡니다.
                  </p>
                  <div className="rounded-card border border-border-subtle">
                     <Table className="table-fixed">
                        <TableHeader>
                           <TableRow>
                              <TableHead>아이디어</TableHead>
                              <TableHead>출처</TableHead>
                              <TableHead className="w-36">관찰 시각</TableHead>
                              <TableHead className="w-40">지표</TableHead>
                              <TableHead className="w-28">값</TableHead>
                              <TableHead className="w-32">출처 유형</TableHead>
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {ideas.flatMap((i) =>
                              i.sources.map((s) => (
                                 <TableRow key={s.id}>
                                    <TableCell className="truncate" title={i.title}>
                                       {i.title}
                                    </TableCell>
                                    <TableCell className="truncate" title={s.url}>
                                       {s.title}
                                    </TableCell>
                                    <TableCell className="text-mono text-text-secondary">{formatObserved(s.observedAt)}</TableCell>
                                    <TableCell className="truncate text-text-secondary">{s.metric?.label ?? '—'}</TableCell>
                                    <TableCell className="text-text-muted">
                                       {s.metric?.value !== undefined ? `${s.metric.value} ${s.metric.unit ?? ''}` : '알 수 없음'}
                                    </TableCell>
                                    <TableCell className="truncate text-text-muted">{s.provenance}</TableCell>
                                 </TableRow>
                              ))
                           )}
                        </TableBody>
                     </Table>
                  </div>
               </WorkspaceTabPanel>
            </div>
            {selected && (
               <Inspector open={inspectorOpen} onOpenChange={setInspectorOpen} title={selected.title} description="아이디어 상세 (데모)">
                  <IdeaInspector
                     idea={selected}
                     onToggleSave={() => update(selected.id, (i) => ({ ...i, status: i.status === 'saved' ? 'new' : 'saved' }))}
                     onToggleReject={() => update(selected.id, (i) => ({ ...i, status: i.status === 'rejected' ? 'new' : 'rejected' }))}
                     onTogglePin={() => update(selected.id, (i) => ({ ...i, pinned: !i.pinned }))}
                  />
               </Inspector>
            )}
         </div>
         <NewIdeaDialog
            open={creating}
            onOpenChange={setCreating}
            onCreate={(title, lane) => {
               const idea: Idea = {
                  id: `idea-local-${Date.now()}`,
                  title,
                  lane,
                  medium: 'short',
                  status: 'new',
                  pinned: false,
                  thumb: '',
                  ratio: '16/9',
                  whyInteresting: '직접 추가한 아이디어 (메모리에만 존재, 새로고침하면 사라짐)',
                  originality: '아직 정의되지 않음',
                  alternatives: [],
                  sources: [],
                  tags: [],
                  demo: true,
               };
               setIdeas((list) => [idea, ...list]);
               setSelectedId(idea.id);
               setInspectorOpen(true);
               reset();
            }}
         />
      </WorkspaceTabs>
   );
}

function NewIdeaDialog({
   open,
   onOpenChange,
   onCreate,
}: {
   open: boolean;
   onOpenChange: (v: boolean) => void;
   onCreate: (title: string, lane: IdeaLane) => void;
}) {
   const [title, setTitle] = useState('');
   const [lane, setLane] = useState<IdeaLane>('original');
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>새 아이디어</DialogTitle>
               <DialogDescription>네트워크 없이 바로 기록합니다. M1b에서는 저장되지 않는 데모입니다.</DialogDescription>
            </DialogHeader>
            <form
               className="flex flex-col gap-3"
               onSubmit={(e) => {
                  e.preventDefault();
                  if (!title.trim()) return;
                  onCreate(title.trim(), lane);
                  setTitle('');
                  onOpenChange(false);
               }}
            >
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="new-idea-title">아이디어 제목</Label>
                  <Input id="new-idea-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="예: 버스 창문에 맺힌 빗방울" autoFocus />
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
               <DialogFooter>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                     취소
                  </Button>
                  <Button type="submit" size="sm" disabled={!title.trim()}>
                     <Lightbulb aria-hidden />
                     추가
                  </Button>
               </DialogFooter>
            </form>
         </DialogContent>
      </Dialog>
   );
}
