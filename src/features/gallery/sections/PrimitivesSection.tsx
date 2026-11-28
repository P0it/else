import { useState } from 'react';
import { ChevronDown, Loader2, Plus, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/ui/button';
import { Badge } from '@/ui/badge';
import { Input } from '@/ui/input';
import { Textarea } from '@/ui/textarea';
import { Label } from '@/ui/label';
import { Checkbox } from '@/ui/checkbox';
import { Switch } from '@/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/ui/dialog';
import {
   DropdownMenu,
   DropdownMenuContent,
   DropdownMenuItem,
   DropdownMenuLabel,
   DropdownMenuSeparator,
   DropdownMenuShortcut,
   DropdownMenuTrigger,
} from '@/ui/dropdown-menu';
import { CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/ui/command';
import { Skeleton } from '@/ui/skeleton';
import { Progress } from '@/ui/progress';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/ui/table';
import { GallerySection, Specimen } from '@/features/gallery/GallerySection';
import { DEMO_TABLE_ROWS } from '@/features/gallery/fixtures';
import { DemoBadge } from '@/patterns/DemoBadge';
import { StatusChip } from '@/patterns/StatusChip';

const VARIANTS = ['default', 'secondary', 'outline', 'ghost', 'destructive', 'link'] as const;
const SIZES = ['xxs', 'xs', 'sm', 'default', 'lg'] as const;

export function PrimitivesSection() {
   const [checked, setChecked] = useState(true);
   const [on, setOn] = useState(false);
   const [paletteOpen, setPaletteOpen] = useState(false);
   return (
      <GallerySection
         id="primitives"
         title="프리미티브"
         evidence="SOURCE: ln-dev7/circle@b0ba7dd components/ui (shadcn new-york, Radix) 그대로 vendoring. 색·라운드는 else/ui 토큰이 shadcn 슬롯으로 매핑되어 적용. Circle 실측: 버튼 xs 28px / sm 32px."
      >
         <Specimen label="Button · variant × size">
            <div className="flex flex-col gap-3 rounded-card border border-border-subtle p-4">
               {VARIANTS.map((v) => (
                  <div key={v} className="flex items-center gap-3">
                     <span className="text-mono w-24 text-text-muted">{v}</span>
                     {SIZES.map((s) => (
                        <Button key={s} variant={v} size={s}>
                           {s === 'xxs' || s === 'xs' ? <Plus aria-hidden /> : null}
                           {v === 'destructive' ? '삭제' : '새 프로젝트'}
                        </Button>
                     ))}
                     <Button variant={v} size="sm" disabled>
                        비활성
                     </Button>
                  </div>
               ))}
               <div className="flex items-center gap-3">
                  <span className="text-mono w-24 text-text-muted">states</span>
                  <Button size="sm" disabled aria-busy="true">
                     <Loader2 className="motion-safe:animate-spin" aria-hidden />
                     내보내는 중
                  </Button>
                  <Tooltip>
                     <TooltipTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-8" aria-label="검색">
                           <Search aria-hidden />
                        </Button>
                     </TooltipTrigger>
                     <TooltipContent>검색 (아이콘 버튼은 툴팁 + aria-label)</TooltipContent>
                  </Tooltip>
                  <Button variant="outline" size="sm" onClick={() => toast('데모 토스트 — 실제 작업은 실행되지 않았습니다')}>
                     토스트 보기
                  </Button>
               </div>
            </div>
         </Specimen>

         <div className="grid grid-cols-3 gap-4">
            <Specimen label="Input · default / invalid / disabled">
               <div className="flex flex-col gap-2">
                  <Label htmlFor="g-title">프로젝트 제목</Label>
                  <Input id="g-title" placeholder="예: 비 오는 도시 4am" />
                  <Input aria-invalid="true" defaultValue="허용되지 않는 경로 /etc" aria-label="잘못된 입력 예시" />
                  <Input disabled defaultValue="비활성 입력" aria-label="비활성 입력 예시" />
               </div>
            </Specimen>
            <Specimen label="Textarea · Select">
               <div className="flex flex-col gap-2">
                  <Textarea placeholder="브리프 메모" aria-label="브리프 메모" />
                  <Select defaultValue="16:9">
                     <SelectTrigger aria-label="비율" className="w-full">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="16:9">16:9 가로</SelectItem>
                        <SelectItem value="9:16">9:16 세로</SelectItem>
                        <SelectItem value="1:1">1:1 정사각</SelectItem>
                     </SelectContent>
                  </Select>
               </div>
            </Specimen>
            <Specimen label="Checkbox · Switch · Badge · Progress">
               <div className="flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                     <Checkbox id="g-check" checked={checked} onCheckedChange={(v) => setChecked(v === true)} />
                     <Label htmlFor="g-check">원본 파일 보존</Label>
                  </div>
                  <div className="flex items-center gap-2">
                     <Switch id="g-switch" checked={on} onCheckedChange={setOn} />
                     <Label htmlFor="g-switch">외부 전송 전 확인</Label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                     <Badge>default</Badge>
                     <Badge variant="secondary">secondary</Badge>
                     <Badge variant="outline">outline</Badge>
                     <DemoBadge />
                  </div>
                  <div className="flex flex-col gap-1">
                     <span className="text-meta text-text-muted">Progress (데모 값 40% — 측정 가능한 작업에만 표시)</span>
                     <Progress value={40} aria-label="데모 진행률" />
                  </div>
               </div>
            </Specimen>
         </div>

         <div className="grid grid-cols-3 gap-4">
            <Specimen label="Dialog · 파괴적 작업 확인">
               <Dialog>
                  <DialogTrigger asChild>
                     <Button variant="outline" size="sm">
                        <Trash2 aria-hidden />
                        링크 제거…
                     </Button>
                  </DialogTrigger>
                  <DialogContent>
                     <DialogHeader>
                        <DialogTitle>프로젝트에서 에셋 링크를 제거할까요?</DialogTitle>
                        <DialogDescription>원본 파일은 삭제되지 않습니다. 데모 다이얼로그이며 실제 동작은 없습니다.</DialogDescription>
                     </DialogHeader>
                     <DialogFooter>
                        <DialogClose asChild>
                           <Button variant="ghost" size="sm">
                              취소
                           </Button>
                        </DialogClose>
                        <DialogClose asChild>
                           <Button variant="destructive" size="sm">
                              링크 제거
                           </Button>
                        </DialogClose>
                     </DialogFooter>
                  </DialogContent>
               </Dialog>
            </Specimen>
            <Specimen label="DropdownMenu">
               <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                     <Button variant="outline" size="sm">
                        보기 옵션
                        <ChevronDown aria-hidden />
                     </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="start">
                     <DropdownMenuLabel>정렬</DropdownMenuLabel>
                     <DropdownMenuItem>
                        최근 수정 <DropdownMenuShortcut>⌘1</DropdownMenuShortcut>
                     </DropdownMenuItem>
                     <DropdownMenuItem>
                        이름 <DropdownMenuShortcut>⌘2</DropdownMenuShortcut>
                     </DropdownMenuItem>
                     <DropdownMenuSeparator />
                     <DropdownMenuItem disabled>그룹 (M2)</DropdownMenuItem>
                  </DropdownMenuContent>
               </DropdownMenu>
            </Specimen>
            <Specimen label="Skeleton · 로딩">
               <div className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="aspect-video w-full rounded-media" />
               </div>
            </Specimen>
         </div>

         <div className="grid grid-cols-2 gap-4">
            <Specimen label="Command 팔레트 (다이얼로그)">
               <Button variant="outline" size="sm" onClick={() => setPaletteOpen(true)}>
                  <Search aria-hidden />
                  명령 팔레트 열기
               </Button>
               <CommandDialog open={paletteOpen} onOpenChange={setPaletteOpen} title="명령 팔레트" description="이동하거나 명령을 실행합니다 (데모)">
                  <CommandInput placeholder="명령 또는 프로젝트 검색…" />
                  <CommandList>
                     <CommandEmpty>결과 없음</CommandEmpty>
                     <CommandGroup heading="이동">
                        <CommandItem onSelect={() => setPaletteOpen(false)}>오늘</CommandItem>
                        <CommandItem onSelect={() => setPaletteOpen(false)}>크리에이티브 레이더</CommandItem>
                        <CommandItem onSelect={() => setPaletteOpen(false)}>라이브러리</CommandItem>
                     </CommandGroup>
                  </CommandList>
               </CommandDialog>
            </Specimen>
            <Specimen label="Table · 데모 행">
               <div className="rounded-card border border-border-subtle">
                  <Table className="table-fixed">
                     <TableHeader>
                        <TableRow>
                           <TableHead>제목</TableHead>
                           <TableHead className="w-20">모드</TableHead>
                           <TableHead className="w-24">상태</TableHead>
                           <TableHead className="w-16 text-right">
                              <DemoBadge />
                           </TableHead>
                        </TableRow>
                     </TableHeader>
                     <TableBody>
                        {DEMO_TABLE_ROWS.map((r) => (
                           <TableRow key={r.title}>
                              <TableCell className="truncate" title={r.title}>
                                 {r.title}
                              </TableCell>
                              <TableCell className="text-text-secondary">{r.mode}</TableCell>
                              <TableCell>
                                 <StatusChip status={r.status} />
                              </TableCell>
                              <TableCell className="text-right text-text-muted">{r.updated}</TableCell>
                           </TableRow>
                        ))}
                     </TableBody>
                  </Table>
               </div>
            </Specimen>
         </div>
      </GallerySection>
   );
}
