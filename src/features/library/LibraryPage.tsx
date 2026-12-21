import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { AudioLines, Copy as CopyIcon, Film, FolderOpen, Image as ImageIcon, Images, LayoutGrid, List, Loader2, SearchX } from 'lucide-react';
import { Button } from '@/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';
import { PageHeader } from '@/layouts/PageHeader';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { MediaCard } from '@/patterns/MediaCard';
import { FilterBar } from '@/patterns/FilterBar';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { useMediaQuery } from '@/lib/use-media-query';
import { ACTIVE_JOB, api, assetThumbUrl, type Asset } from '@/lib/api';
import { formatBytes, formatDuration, nearestRatio } from '@/lib/format';
import { AssetInspector } from '@/features/library/AssetInspector';
import { ImportDialog } from '@/features/library/ImportDialog';
import { UploadButton, UploadStatus, useFileDrop, useUploader } from '@/features/library/upload';
import { cn } from '@/lib/cn';

const KIND_ICON = { image: ImageIcon, video: Film, audio: AudioLines } as const;
const KIND_LABEL = { image: '이미지', video: '영상', audio: '오디오' } as const;
const STATUS_LABEL = { ok: '정상', missing: '파일 없음' } as const;

function metaLine(a: Asset) {
   const parts: string[] = [KIND_LABEL[a.kind]];
   const d = formatDuration(a.durationSec);
   if (d && a.kind !== 'image') parts.push(d);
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
   const [selectedId, setSelectedId] = useState<string | null>(null);
   const [open, setOpen] = useState(false);
   const [importing, setImporting] = useState(false);
   const uploader = useUploader();
   const drop = useFileDrop((files) => void uploader.upload(files), uploader.busy);

   const jobs = useQuery({
      queryKey: ['jobs', 'imports'],
      queryFn: () => api.jobs(20),
      refetchInterval: (q) => (q.state.data?.jobs.some((j) => j.type === 'assets.import' && ACTIVE_JOB.includes(j.status)) ? 1000 : false),
   });
   const activeImport = jobs.data?.jobs.find((j) => j.type === 'assets.import' && ACTIVE_JOB.includes(j.status));
   const assets = useQuery({ queryKey: ['assets'], queryFn: api.assets, refetchInterval: activeImport ? 1500 : false });
   // Polling stops as soon as the import is no longer active, so the last batch could be missed: refetch once when
   // an import finished after the asset list was last loaded (fast imports can finish between two polls).
   const lastImportDone = Math.max(0, ...(jobs.data?.jobs ?? []).filter((j) => j.type === 'assets.import' && j.finishedAt).map((j) => Date.parse(j.finishedAt!)));
   const { dataUpdatedAt, refetch: refetchAssets, isFetching: fetchingAssets } = assets;
   useEffect(() => {
      if (lastImportDone > dataUpdatedAt && !fetchingAssets) void refetchAssets();
   }, [lastImportDone, dataUpdatedAt, fetchingAssets, refetchAssets]);

   const list = useMemo(() => assets.data?.assets ?? [], [assets.data]);
   const visible = useMemo(() => {
      const q = search.trim().toLowerCase();
      return list
         .filter((a) => kind === 'all' || a.kind === kind)
         .filter((a) => status === 'all' || a.status === status)
         .filter((a) => !q || `${a.name} ${a.tags.join(' ')}`.toLowerCase().includes(q));
   }, [list, search, kind, status]);
   const effectiveId = selectedId ?? (wide ? visible[0]?.id : undefined) ?? null;
   const selected = list.find((a) => a.id === effectiveId);
   const inspectorOpen = selectedId ? open : wide && !!selected;
   const reset = () => {
      setSearch('');
      setKind('all');
      setStatus('all');
   };
   const select = (id: string) => {
      setSelectedId(id);
      setOpen(true);
   };

   return (
      <div className="relative flex h-full min-h-0 flex-col" {...drop.handlers}>
         {drop.over && (
            <div className="pointer-events-none absolute inset-2 z-10 flex items-center justify-center rounded-card border border-dashed border-border-strong bg-surface-raised">
               <p className="text-body text-text-secondary">여기에 놓으면 라이브러리로 올립니다</p>
            </div>
         )}
         <PageHeader
            title="라이브러리"
            count={assets.data ? list.length : undefined}
            actions={
               <>
                  {activeImport && (
                     <Link to="/jobs" className="text-meta inline-flex items-center gap-1.5 rounded-control px-2 py-1 text-text-secondary hover:bg-surface-hover">
                        <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
                        가져오는 중{activeImport.progress !== null ? ` ${Math.round(activeImport.progress * 100)}%` : ''}
                     </Link>
                  )}
                  <UploadButton onFiles={(files) => void uploader.upload(files)} disabled={assets.isError || uploader.busy} />
                  <Button size="xs" variant="ghost" onClick={() => setImporting(true)} disabled={assets.isError}>
                     <FolderOpen aria-hidden />
                     폴더에서 가져오기
                  </Button>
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
                           options: [{ value: 'all', label: '모든 종류' }, ...Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))],
                        },
                        {
                           id: 'status',
                           label: '상태',
                           value: status,
                           onChange: setStatus,
                           options: [{ value: 'all', label: '모든 상태' }, ...Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))],
                        },
                     ]}
                  />
                  <div role="group" aria-label="보기 방식" className="ml-2 flex shrink-0 gap-0.5">
                     <Button variant="ghost" size="icon" className={cn('size-7', view === 'grid' && 'bg-surface-selected')} aria-pressed={view === 'grid'} aria-label="격자 보기" onClick={() => setView('grid')}>
                        <LayoutGrid aria-hidden />
                     </Button>
                     <Button variant="ghost" size="icon" className={cn('size-7', view === 'list' && 'bg-surface-selected')} aria-pressed={view === 'list'} aria-label="목록 보기" onClick={() => setView('list')}>
                        <List aria-hidden />
                     </Button>
                  </div>
               </>
            }
         />
         {(uploader.state || uploader.error) && (
            <div className="border-b border-border-subtle px-4 py-2">
               <UploadStatus state={uploader.state} error={uploader.error} />
            </div>
         )}
         <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1 overflow-auto p-4">
               {assets.isError ? (
                  <ServerError error={assets.error} onRetry={() => assets.refetch()} />
               ) : assets.isPending ? null : list.length === 0 ? (
                  <EmptyState
                     icon={Images}
                     title="아직 가져온 에셋이 없습니다"
                     description="영상·사진·오디오 파일을 이 화면에 끌어다 놓거나 '파일 올리기'를 누르세요. 앱 작업 폴더에 복사본을 만들고, 원래 파일은 건드리지 않습니다."
                     action={
                        <div className="flex gap-2">
                           <UploadButton size="sm" variant="default" onFiles={(files) => void uploader.upload(files)} disabled={uploader.busy} />
                           <Button size="sm" variant="ghost" onClick={() => setImporting(true)}>
                              <FolderOpen aria-hidden />
                              폴더에서 가져오기
                           </Button>
                        </div>
                     }
                  />
               ) : visible.length === 0 ? (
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
                              thumb={{
                                 src: a.hasThumb ? assetThumbUrl(a.id) : undefined,
                                 ratio: nearestRatio(a.width, a.height),
                                 status: a.status,
                                 kind: a.kind,
                                 duration: a.kind !== 'image' ? formatDuration(a.durationSec) : undefined,
                              }}
                              frameRatio="16/9"
                              selected={inspectorOpen && a.id === effectiveId}
                              onSelect={() => select(a.id)}
                              badges={
                                 a.duplicatePaths.length ? (
                                    <span className="text-meta inline-flex items-center gap-1 rounded-control bg-canvas px-1.5 py-0.5 text-text-secondary">
                                       <CopyIcon className="size-3" aria-hidden />
                                       중복 {a.duplicatePaths.length}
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
                           </TableRow>
                        </TableHeader>
                        <TableBody>
                           {visible.map((a) => (
                              <TableRow key={a.id} data-state={inspectorOpen && a.id === effectiveId ? 'selected' : undefined}>
                                 <TableCell className="truncate">
                                    <button
                                       type="button"
                                       onClick={() => select(a.id)}
                                       className="max-w-full truncate rounded-control text-left font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                                       title={a.path}
                                    >
                                       {a.name}
                                    </button>
                                 </TableCell>
                                 <TableCell className="text-text-secondary">{KIND_LABEL[a.kind]}</TableCell>
                                 <TableCell className="text-mono text-text-secondary">
                                    {(a.kind !== 'image' && formatDuration(a.durationSec)) || (a.width ? `${a.width}×${a.height}` : '—')}
                                 </TableCell>
                                 <TableCell className="text-text-secondary">{formatBytes(a.sizeBytes)}</TableCell>
                                 <TableCell className={cn(a.status === 'missing' ? 'text-warning' : 'text-text-secondary')}>{STATUS_LABEL[a.status]}</TableCell>
                              </TableRow>
                           ))}
                        </TableBody>
                     </Table>
                  </div>
               )}
            </div>
            {selected && (
               <Inspector
                  open={inspectorOpen}
                  onOpenChange={(o) => {
                     setSelectedId(selected.id);
                     setOpen(o);
                  }}
                  title={selected.name}
                  description="에셋 상세"
               >
                  <AssetInspector
                     asset={selected}
                     onRemoved={() => {
                        setSelectedId(null);
                        setOpen(false);
                     }}
                  />
               </Inspector>
            )}
         </div>
         <ImportDialog open={importing} onOpenChange={setImporting} />
      </div>
   );
}
