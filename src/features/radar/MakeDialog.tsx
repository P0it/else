import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Camera, Loader2, Sparkles, Wand2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { ApiError } from '@/lib/api';
import { cn } from '@/lib/cn';
import { radarApi, type DailyItem, type MakeMode } from '@/lib/scout-api';

const MODES: { value: MakeMode; title: string; body: string; icon: typeof Camera }[] = [
   {
      value: 'footage',
      title: '내가 찍은 영상으로',
      body: '같은 구성(훅·전개·길이)으로 직접 찍을 샷리스트와 대본 초안을 AI가 씁니다. 찍은 영상은 편집 단계에서 넣습니다.',
      icon: Camera,
   },
   {
      value: 'generate',
      title: '생성형으로',
      body: '모든 샷을 이미지·영상 생성 프롬프트로 씁니다. 생성 서비스는 아직 연결하지 않아서, 프롬프트를 외부 도구에 넣고 만든 결과를 가져오는 방식입니다.',
      icon: Wand2,
   },
];

/** "이걸로 만들기": a project with this video as the reference, and a director draft in the same structure. */
export function MakeDialog({ item, open, onOpenChange }: { item: DailyItem; open: boolean; onOpenChange: (v: boolean) => void }) {
   const qc = useQueryClient();
   const navigate = useNavigate();
   const [mode, setMode] = useState<MakeMode>('footage');
   const make = useMutation({
      mutationFn: () => radarApi.make(item.id, mode),
      onSuccess: (r) => {
         qc.invalidateQueries({ queryKey: ['projects'] });
         qc.invalidateQueries({ queryKey: ['jobs'] });
         toast(r.transcript ? '프로젝트를 만들고 AI 초안을 시작했습니다' : '프로젝트를 만들고 AI 초안을 시작했습니다 (대본은 읽지 못해 제목·길이로 추정합니다)');
         onOpenChange(false);
         navigate(`/projects/${r.project.id}/script`);
      },
   });
   return (
      <Dialog open={open} onOpenChange={(v) => !make.isPending && onOpenChange(v)}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>이걸로 만들기</DialogTitle>
               <DialogDescription className="line-clamp-2 break-words">{item.title || item.url}</DialogDescription>
            </DialogHeader>
            <div role="radiogroup" aria-label="만드는 방식" className="flex flex-col gap-2">
               {MODES.map((m) => (
                  <button
                     key={m.value}
                     type="button"
                     role="radio"
                     aria-checked={mode === m.value}
                     onClick={() => setMode(m.value)}
                     disabled={make.isPending}
                     className={cn(
                        'flex items-start gap-3 rounded-card border p-3 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50',
                        mode === m.value ? 'border-accent-primary bg-surface-selected' : 'border-border-subtle'
                     )}
                  >
                     <m.icon className="mt-0.5 size-4 shrink-0 text-text-secondary" aria-hidden />
                     <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-body font-medium text-text-primary">{m.title}</span>
                        <span className="text-meta text-text-secondary">{m.body}</span>
                     </span>
                  </button>
               ))}
            </div>
            <p className="text-meta text-text-muted">레퍼런스 대본을 무료로 한 번 읽고, AI 초안은 Claude 구독으로 실행합니다(추가 비용 없음). 초안은 스크립트 단계에서 검토한 뒤 반영합니다.</p>
            {make.isError && <p className="text-meta text-danger">{make.error instanceof ApiError ? make.error.message : String(make.error)}</p>}
            <DialogFooter>
               <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)} disabled={make.isPending}>
                  취소
               </Button>
               <Button type="button" size="sm" onClick={() => make.mutate()} disabled={make.isPending}>
                  {make.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                  {make.isPending ? '대본 읽는 중' : '프로젝트 만들기'}
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}
