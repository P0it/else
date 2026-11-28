import { FileWarning, Link2, Link2Off, RefreshCw } from 'lucide-react';
import { MediaFrame } from '@/patterns/MediaFrame';
import { MediaThumb } from '@/patterns/MediaThumb';
import { MetaList } from '@/patterns/MetaList';
import { PendingAction } from '@/patterns/PendingAction';
import { DemoBadge } from '@/patterns/DemoBadge';
import { ASSETS, ASSET_KIND_LABELS, PROJECTS, formatBytes, formatDuration, type Asset } from '@/features/fixtures';

export function AssetInspector({ asset }: { asset: Asset }) {
   const parent = asset.parentId ? ASSETS.find((a) => a.id === asset.parentId) : undefined;
   const linked = asset.linkedProjects.map((id) => PROJECTS.find((p) => p.id === id)?.title ?? id);
   return (
      <div className="flex flex-col gap-4">
         {asset.status === 'missing' ? (
            <>
               <MediaThumb ratio={asset.ratio} alt={asset.name} status="missing" />
               <div role="alert" className="flex items-start gap-2 rounded-card border border-border-subtle bg-surface-raised p-3">
                  <FileWarning className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                  <div className="flex min-w-0 flex-col gap-1.5">
                     <p className="text-body font-medium">원본 파일을 찾을 수 없습니다</p>
                     <p className="text-meta text-text-muted">경로가 바뀌었거나 외장 드라이브가 분리되었을 수 있습니다. 메타데이터와 프로젝트 연결은 유지됩니다.</p>
                     <PendingAction label="다시 연결" milestone="M2" icon={RefreshCw} />
                  </div>
               </div>
            </>
         ) : asset.kind === 'video' && asset.src ? (
            <MediaFrame ratio={asset.ratio}>
               <video src={asset.src} poster={asset.thumb} controls muted playsInline preload="metadata" className="absolute inset-0 size-full object-contain" aria-label={`${asset.name} 미리보기`} />
            </MediaFrame>
         ) : (
            <MediaThumb src={asset.thumb} ratio={asset.ratio} alt={asset.name} status={asset.status} kind={asset.kind} fit="contain" />
         )}

         <div className="flex items-center gap-2">
            {asset.duplicateCount && (
               <span className="text-meta text-text-secondary">같은 해시 {asset.duplicateCount}회 가져옴 · 원본 1개만 저장</span>
            )}
            <DemoBadge className="ml-auto" />
         </div>

         <MetaList
            items={[
               ['종류', ASSET_KIND_LABELS[asset.kind]],
               ['해상도', asset.width && asset.height ? `${asset.width}×${asset.height}` : undefined],
               ['길이', formatDuration(asset.durationSec)],
               ['코덱', asset.codec],
               ['크기', formatBytes(asset.sizeBytes)],
               ['해시', <span className="text-mono">sha256 {asset.hash}…</span>],
               ['출처·권리', asset.rights],
               ['태그', asset.tags.join(', ') || undefined],
               ['원본', parent?.name],
               ['연결 프로젝트', linked.length ? linked.join(', ') : undefined],
               ['가져온 날짜', asset.importedAt],
            ]}
         />

         <div className="flex flex-col gap-2">
            <div className="flex flex-wrap gap-2">
               <PendingAction label="프로젝트에 연결" milestone="M2" icon={Link2} />
               <PendingAction label="링크 제거" milestone="M2" icon={Link2Off} />
            </div>
            <p className="text-meta text-text-muted">링크를 제거해도 원본 파일은 삭제하지 않습니다.</p>
         </div>
      </div>
   );
}
