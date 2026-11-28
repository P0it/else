import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { FileWarning, Link2, RefreshCw, Trash2 } from 'lucide-react';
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
import { MediaFrame } from '@/patterns/MediaFrame';
import { MediaThumb } from '@/patterns/MediaThumb';
import { MetaList } from '@/patterns/MetaList';
import { api, ApiError, assetMediaUrl, assetThumbUrl, type Asset } from '@/lib/api';
import { formatBytes, formatDuration, nearestRatio } from '@/lib/format';

const KIND_LABEL = { image: '이미지', video: '영상', audio: '오디오' } as const;
const RELINK_ERRORS: Record<string, string> = {
   HASH_MISMATCH: '원래 파일과 내용이 다릅니다. 같은 파일만 다시 연결할 수 있습니다.',
   OUTSIDE_ROOT: '허용 폴더 밖의 경로입니다. 설정에서 폴더를 먼저 허용하세요.',
   NOT_FOUND: '파일이 없습니다.',
   NOT_ALLOWED: '전체 경로를 입력하세요.',
};

function Preview({ asset }: { asset: Asset }) {
   const ratio = nearestRatio(asset.width, asset.height);
   const thumb = asset.hasThumb ? assetThumbUrl(asset.id) : undefined;
   if (asset.status === 'missing') return <MediaThumb ratio={ratio} alt={asset.name} status="missing" />;
   if (asset.kind === 'video') {
      return (
         <MediaFrame ratio={ratio}>
            <video src={assetMediaUrl(asset.id)} poster={thumb} controls muted playsInline preload="metadata" className="absolute inset-0 size-full object-contain" aria-label={`${asset.name} 미리보기`} />
         </MediaFrame>
      );
   }
   if (asset.kind === 'audio') {
      return (
         <div className="flex flex-col gap-2">
            <MediaThumb src={thumb} ratio="16/9" alt={`${asset.name} 파형`} kind="audio" fit="contain" />
            <audio src={assetMediaUrl(asset.id)} controls preload="metadata" className="w-full" aria-label={`${asset.name} 재생`} />
         </div>
      );
   }
   return <MediaThumb src={assetMediaUrl(asset.id)} ratio={ratio} alt={asset.name} fit="contain" />;
}

function LinkToProject({ assetId }: { assetId: string }) {
   const qc = useQueryClient();
   const projects = useQuery({ queryKey: ['projects'], queryFn: api.projects });
   const [projectId, setProjectId] = useState<string>('');
   const link = useMutation({
      mutationFn: () => api.linkAsset(projectId, assetId),
      onSuccess: (p) => {
         qc.setQueryData(['project', p.id], p);
         qc.invalidateQueries({ queryKey: ['projects'] });
      },
   });
   const list = projects.data?.projects ?? [];
   const linkedTo = list.filter((p) => p.assets.some((a) => a.id === assetId));
   if (projects.isPending) return null;
   if (list.length === 0) return <p className="text-meta text-text-muted">연결할 프로젝트가 없습니다.</p>;
   return (
      <div className="flex flex-col gap-1.5">
         <div className="flex gap-2">
            <Select value={projectId} onValueChange={setProjectId}>
               <SelectTrigger aria-label="연결할 프로젝트" className="h-7 min-w-0 flex-1">
                  <SelectValue placeholder="프로젝트 선택" />
               </SelectTrigger>
               <SelectContent>
                  {list.map((p) => (
                     <SelectItem key={p.id} value={p.id}>
                        {p.title}
                     </SelectItem>
                  ))}
               </SelectContent>
            </Select>
            <Button size="xs" variant="secondary" disabled={!projectId || link.isPending} onClick={() => link.mutate()}>
               <Link2 aria-hidden />
               프로젝트에 연결
            </Button>
         </div>
         {link.isSuccess && <p className="text-meta text-success">연결했습니다.</p>}
         {linkedTo.length > 0 && <p className="text-meta text-text-muted">연결됨: {linkedTo.map((p) => p.title).join(', ')}</p>}
      </div>
   );
}

export function AssetInspector({ asset, onRemoved }: { asset: Asset; onRemoved: () => void }) {
   const qc = useQueryClient();
   const [relinkPath, setRelinkPath] = useState('');
   const [confirmRemove, setConfirmRemove] = useState(false);
   const relink = useMutation({
      mutationFn: () => api.relinkAsset(asset.id, relinkPath.trim()),
      onSuccess: () => {
         setRelinkPath('');
         qc.invalidateQueries({ queryKey: ['assets'] });
      },
   });
   const remove = useMutation({
      mutationFn: () => api.removeAsset(asset.id),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['assets'] });
         onRemoved();
      },
   });
   const relinkError = relink.error instanceof ApiError ? (RELINK_ERRORS[relink.error.code] ?? relink.error.message) : null;

   return (
      <div className="flex flex-col gap-4">
         <Preview asset={asset} />

         {asset.status === 'missing' && (
            <div role="alert" className="flex items-start gap-2 rounded-card border border-border-subtle bg-surface-raised p-3">
               <FileWarning className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
               <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <p className="text-body font-medium">원본 파일을 찾을 수 없습니다</p>
                  <p className="text-meta break-words text-text-muted">마지막 위치: {asset.path}. 옮긴 파일의 새 경로를 입력하면 내용(해시)이 같을 때만 다시 연결합니다.</p>
                  <form
                     className="flex flex-col gap-1.5"
                     onSubmit={(e) => {
                        e.preventDefault();
                        if (relinkPath.trim()) relink.mutate();
                     }}
                  >
                     <Label htmlFor={`relink-${asset.id}`} className="text-meta">
                        새 경로
                     </Label>
                     <div className="flex gap-2">
                        <Input
                           id={`relink-${asset.id}`}
                           value={relinkPath}
                           onChange={(e) => {
                              setRelinkPath(e.target.value);
                              if (relink.isError) relink.reset();
                           }}
                           className="text-mono h-7"
                           aria-invalid={relinkError ? true : undefined}
                        />
                        <Button type="submit" size="xs" variant="secondary" disabled={!relinkPath.trim() || relink.isPending}>
                           <RefreshCw aria-hidden />
                           다시 연결
                        </Button>
                     </div>
                     {relinkError && <p className="text-meta text-danger">{relinkError}</p>}
                  </form>
               </div>
            </div>
         )}

         <MetaList
            items={[
               ['종류', KIND_LABEL[asset.kind]],
               ['해상도', asset.width && asset.height ? `${asset.width}×${asset.height}` : undefined],
               ['길이', formatDuration(asset.durationSec)],
               ['코덱', [asset.codec, asset.audioCodec && asset.audioCodec !== asset.codec ? asset.audioCodec : undefined].filter(Boolean).join(' · ') || undefined],
               ['프레임', asset.fps ? `${asset.fps} fps` : undefined],
               ['크기', formatBytes(asset.sizeBytes)],
               ['해시', <span className="text-mono">sha256 {asset.hashPrefix}…</span>],
               ['원본 위치', <span className="text-mono break-all">{asset.path}</span>],
               ['같은 파일', asset.duplicatePaths.length ? `${asset.duplicatePaths.length}곳 더 있음 (한 번만 저장)` : undefined],
               ['가져온 시각', asset.importedAt.slice(0, 16).replace('T', ' ')],
            ]}
         />

         <div className="flex flex-col gap-2">
            <LinkToProject assetId={asset.id} />
            <div className="flex flex-wrap gap-2">
               <Button size="xs" variant="outline" onClick={() => setConfirmRemove(true)}>
                  <Trash2 aria-hidden />
                  라이브러리에서 제거
               </Button>
            </div>
            <p className="text-meta text-text-muted">제거해도 원본 파일은 그대로 남습니다. 작업 폴더의 썸네일만 지웁니다.</p>
         </div>

         <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>라이브러리에서 제거할까요?</AlertDialogTitle>
                  <AlertDialogDescription>{asset.name} 기록과 썸네일만 지웁니다. 원본 파일({asset.path})은 삭제하지 않습니다.</AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()}>제거</AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
