import { useMemo, useState } from 'react';
import { AudioLines, Copy as CopyIcon, Film, Image as ImageIcon, LayoutGrid, List, SearchX, Upload } from 'lucide-react';
import { Button } from '@/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';
import { PageHeader } from '@/layouts/PageHeader';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { MediaCard } from '@/patterns/MediaCard';
import { FilterBar } from '@/patterns/FilterBar';
import { EmptyState } from '@/patterns/EmptyState';
import { DemoBadge } from '@/patterns/DemoBadge';
import { PendingAction } from '@/patterns/PendingAction';
import { useMediaQuery } from '@/lib/use-media-query';
import { ASSETS, ASSET_KIND_LABELS, ASSET_STATUS_LABELS, formatBytes, formatDuration, type Asset } from '@/features/fixtures';
import { AssetInspector } from '@/features/library/AssetInspector';
import { cn } from '@/lib/cn';

const KIND_ICON = { image: ImageIcon, video: Film, audio: AudioLines } as const;

function metaLine(a: Asset) {
   const parts = [ASSET_KIND_LABELS[a.kind]];
   if (a.durationSec !== undefined) parts.push(formatDuration(a.durationSec)!);
   else if (a.width && a.height) parts.push(`${a.width}×${a.height}`);
   parts.push(formatBytes(a.sizeBytes));
   return parts.join(' · ');
}

export function LibraryPage() {
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const [view, setView] = useState<'grid' | 'list'>('grid');
   const [search, setSearch] = useState('');
   const [kind, setKind] = useState('all');
   const [status, setStatus] = useState('all');
   const [selectedId, setSelectedId] = useState(ASSETS[0].id);
   const [open, setOpen] = useState(wide);

   const reset = () => {
      setSearch('');
      setKind('all');
      setStatus('all');
   };
   const visible = useMemo(() => {
      const q = search.trim().toLowerCase();
      return ASSETS.filter((a) => kind === 'all' || a.kind === kind)
         .filter((a) => status === 'all' || a.status === status)
         .filter((a) => !q || `${a.name} ${a.tags.join(' ')}`.toLowerCase().includes(q));
   }, [search, kind, status]);
   const selected = ASSETS.find((a) => a.id === selectedId);
   const select = (id: string) => {
      setSelectedId(id);
      setOpen(true);
   };

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader
            title="라이브러리"
            count={ASSETS.length}
            actions={
               <>
                  <PendingAction label="가져오기" milestone="M2" icon={Upload} />
                  <DemoBadge />
               </>
            }
            options={
               <>
                  <FilterBar
                     search={search}
                     onSearch={setSearch}
                     searchLabel="에셋 검색"
                     resultCount={visible.length}
                     onReset={reset}
                     filters={[
                        {
                           id: 'kind',
                           label: '종류',
                           value: kind,
                           onChange: setKind,
                           options: [{ value: 'all', label: '모든 종류' }, ...Object.entries(ASSET_KIND_LABELS).map(([value, label]) => ({ value, label }))],
                        },
                        {
                           id: 'status',
                           label: '상태',
                           value: status,
                           onChange: setStatus,
                           options: [{ value: 'all', label: '모든 상태' }, ...Object.entries(ASSET_STATUS_LABELS).map(([value, label]) => ({ value, label }))],
                        },
                     ]}
                  />
                  <div role="group" aria-label="보기 방식" className="ml-2 flex shrink-0 gap-0.5">
                     <Button
                        variant="ghost"
                        size="icon"
                        className={cn('size-7', view === 'grid' && 'bg-surface-selected')}
                        aria-pressed={view === 'grid'}
                        aria-label="격자 보기"
                        onClick={() => setView('grid')}
                     >
                        <LayoutGrid aria-hidden />
                     </Button>
                     <Button
                        variant="ghost"
                        size="icon"
                        className={cn('size-7', view === 'list' && 'bg-surface-selected')}
                        aria-pressed={view === 'list'}
                        aria-label="목록 보기"
                        onClick={() => setView('list')}
                     >
                        <List aria-hidden />
                     </Button>
                  </div>
               </>
            }
         />
         <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-4">
               {visible.length === 0 ? (
                  <EmptyState
                     icon={SearchX}
                     title="조건에 맞는 에셋이 없습니다"
                     action={
                        <Button size="sm" variant="secondary" onClick={reset}>
                           필터 초기화
                        </Button>
                     }
                  />
               ) : view === 'grid' ? (
                  <div data-asset-grid className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
                     {visible.map((a) => {
                        const Icon = KIND_ICON[a.kind];
                        return (
                           <MediaCard
                              key={a.id}
                              title={a.name}
                              thumb={{ src: a.thumb, ratio: a.ratio, status: a.status, kind: a.kind, duration: formatDuration(a.durationSec) }}
                              frameRatio="16/9"
                              selected={open && a.id === selectedId}
                              onSelect={() => select(a.id)}
                              badges={
                                 a.duplicateCount ? (
                                    <span className="text-meta inline-flex items-center gap-1 rounded-control bg-canvas px-1.5 py-0.5 text-text-secondary">
                                       <CopyIcon className="size-3" aria-hidden />
                                       중복 {a.duplicateCount}
                                    </span>
                                 ) : undefined
                              }
                              meta={
                                 <>
                                    <Icon className="size-3 shrink-0" aria-hidden />
                                    <span className="truncate">{metaLine(a)}</span>
                                 </>
                              }
                           />
                        );
                     })}
                  </div>
               ) : (
                  <div className="rounded-card border border-border-subtle">
                     <Table className="table-fixed">
                        <TableHeader>
                           <TableRow>
                              <TableHead>이름</TableHead>
                              <TableHead className="w-20">종류</TableHead>
                              <TableHead className="w-32">해상도 · 길이</TableHead>
                              <TableHead className="w-24">크기</TableHead>
                              <TableHead className="w-24">상태</TableHead>
                              <TableHead className="w-40">태그</TableHead>
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {visible.map((a) => (
                              <TableRow key={a.id} data-state={open && a.id === selectedId ? 'selected' : undefined}>
                                 <TableCell className="truncate">
                                    <button
                                       type="button"
                                       onClick={() => select(a.id)}
                                       className="max-w-full truncate rounded-control text-left font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                                       title={a.name}
                                    >
                                       {a.name}
                                    </button>
                                 </TableCell>
                                 <TableCell className="text-text-secondary">{ASSET_KIND_LABELS[a.kind]}</TableCell>
                                 <TableCell className="text-mono text-text-secondary">
                                    {formatDuration(a.durationSec) ?? (a.width ? `${a.width}×${a.height}` : '—')}
                                 </TableCell>
                                 <TableCell className="text-text-secondary">{formatBytes(a.sizeBytes)}</TableCell>
                                 <TableCell className={cn(a.status === 'missing' ? 'text-warning' : 'text-text-secondary')}>{ASSET_STATUS_LABELS[a.status]}</TableCell>
                                 <TableCell className="truncate text-text-muted">{a.tags.join(', ')}</TableCell>
                              </TableRow>
                           ))}
                        </TableBody>
                     </Table>
                  </div>
               )}
            </div>
            {selected && (
               <Inspector open={open} onOpenChange={setOpen} title={selected.name} description="에셋 상세 (데모)">
                  <AssetInspector asset={selected} />
               </Inspector>
            )}
         </div>
      </div>
   );
}
