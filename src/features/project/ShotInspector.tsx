import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Copy, Save, Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Textarea } from '@/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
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
import { StatusChip } from '@/patterns/StatusChip';
import { copyText } from '@/lib/clipboard';
import { api, type Shot, type ShotPatch, type ShotSourceType } from '@/lib/api';
import { toCardShot } from '@/features/project/mappers';

const TEXT_FIELDS = [
   ['purpose', '목적'],
   ['framing', '프레이밍'],
   ['motion', '움직임'],
   ['lighting', '조명'],
   ['audio', '오디오'],
] as const;
const SOURCE_TYPES: ShotSourceType[] = ['A-roll', 'B-roll', '생성형', '화면 녹화'];

export function ShotInspector({ shot, onDeleted }: { shot: Shot; onDeleted: () => void }) {
   const qc = useQueryClient();
   const [draft, setDraft] = useState<ShotPatch>({});
   const [confirmDelete, setConfirmDelete] = useState(false);
   useEffect(() => setDraft({}), [shot.id]);
   const value = <K extends keyof ShotPatch>(k: K) => (draft[k] ?? shot[k as keyof Shot]) as NonNullable<ShotPatch[K]>;
   const set = <K extends keyof ShotPatch>(k: K, v: ShotPatch[K]) => setDraft((d) => ({ ...d, [k]: v }));
   const dirty = Object.keys(draft).length > 0;
   const invalidate = () => qc.invalidateQueries({ queryKey: ['shots', shot.projectId] });
   const save = useMutation({
      mutationFn: () => api.updateShot(shot.id, draft),
      onSuccess: () => {
         setDraft({});
         invalidate();
      },
   });
   const remove = useMutation({
      mutationFn: () => api.deleteShot(shot.id),
      onSuccess: () => {
         invalidate();
         onDeleted();
      },
   });
   const card = toCardShot(shot);

   return (
      <form
         className="flex flex-col gap-4"
         onSubmit={(e) => {
            e.preventDefault();
            if (dirty) save.mutate();
         }}
      >
         <MediaThumb src={card.thumb} ratio="16/9" alt={shot.title} duration={`${shot.durationSec}s`} />
         <div className="flex items-center gap-2">
            <StatusChip status={shot.status} />
            <Button type="submit" size="xs" variant="secondary" className="ml-auto" disabled={!dirty || save.isPending}>
               <Save aria-hidden />
               {dirty ? '저장' : '저장됨'}
            </Button>
         </div>
         <div className="flex flex-col gap-1.5">
            <Label htmlFor="shot-title" className="text-meta">
               제목
            </Label>
            <Input id="shot-title" value={value('title')} onChange={(e) => set('title', e.target.value)} className="h-8" />
         </div>
         <div className="grid grid-cols-2 gap-2">
            <div className="flex flex-col gap-1.5">
               <Label htmlFor="shot-duration" className="text-meta">
                  길이(초)
               </Label>
               <Input
                  id="shot-duration"
                  type="number"
                  min={0.5}
                  step={0.5}
                  value={value('durationSec')}
                  onChange={(e) => set('durationSec', Math.max(0.5, Number(e.target.value) || 0.5))}
                  className="h-8"
               />
            </div>
            <div className="flex flex-col gap-1.5">
               <Label htmlFor="shot-source" className="text-meta">
                  소스
               </Label>
               <Select value={value('sourceType')} onValueChange={(v) => set('sourceType', v as ShotSourceType)}>
                  <SelectTrigger id="shot-source" className="h-8 w-full">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {SOURCE_TYPES.map((s) => (
                        <SelectItem key={s} value={s}>
                           {s}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
            </div>
         </div>
         {TEXT_FIELDS.map(([k, label]) => (
            <div key={k} className="flex flex-col gap-1.5">
               <Label htmlFor={`shot-${k}`} className="text-meta">
                  {label}
               </Label>
               <Input id={`shot-${k}`} value={value(k)} onChange={(e) => set(k, e.target.value)} className="h-8" />
            </div>
         ))}
         <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
               <Label htmlFor="shot-prompt" className="text-meta">
                  프롬프트 (외부 생성기용)
               </Label>
               <Button type="button" size="xxs" variant="outline" onClick={() => copyText(value('prompt'), '프롬프트')}>
                  <Copy aria-hidden />
                  복사
               </Button>
            </div>
            <Textarea id="shot-prompt" value={value('prompt')} onChange={(e) => set('prompt', e.target.value)} rows={4} className="text-mono" />
         </div>
         {save.isError && <p className="text-meta text-danger">저장하지 못했습니다: {String(save.error)}</p>}
         <div className="border-t border-border-subtle pt-3">
            <Button type="button" size="xs" variant="ghost" className="text-text-secondary" onClick={() => setConfirmDelete(true)}>
               <Trash2 aria-hidden />이 샷 삭제
            </Button>
         </div>
         <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>샷을 삭제할까요?</AlertDialogTitle>
                  <AlertDialogDescription>{shot.title} — 샷과 후보 기록을 지웁니다. 연결된 라이브러리 에셋과 원본 파일은 그대로 남습니다.</AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()}>삭제</AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </form>
   );
}
