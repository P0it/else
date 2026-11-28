import { useEffect } from 'react';
import { useSearchParams } from 'react-router';
import { PageHeader } from '@/layouts/PageHeader';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { GALLERY_SECTIONS } from '@/features/gallery/fixtures';
import { BrandSection } from '@/features/gallery/sections/BrandSection';
import { FontCompareSection } from '@/features/gallery/sections/FontCompareSection';
import { ColorSection } from '@/features/gallery/sections/ColorSection';
import { TypographySection } from '@/features/gallery/sections/TypographySection';
import { PrimitivesSection } from '@/features/gallery/sections/PrimitivesSection';
import { LayoutSection } from '@/features/gallery/sections/LayoutSection';
import { PatternsSection } from '@/features/gallery/sections/PatternsSection';
import { DemoBadge } from '@/patterns/DemoBadge';

type LatinFont = 'geist' | 'inter';
type KoFont = 'pretendard' | 'noto';

/** In-app component gallery (D-005). Query: ?theme=dark|light (ThemeProvider), ?font=geist|inter, ?ko=pretendard|noto. */
export function GalleryPage() {
   const [params, setParams] = useSearchParams();
   const font = (params.get('font') as LatinFont) || 'geist';
   const ko = (params.get('ko') as KoFont) || 'pretendard';

   useEffect(() => {
      const root = document.documentElement;
      root.dataset.font = font;
      root.dataset.fontKo = ko;
      return () => {
         delete root.dataset.font;
         delete root.dataset.fontKo;
      };
   }, [font, ko]);

   const setParam = (k: string, v: string) => {
      const next = new URLSearchParams(params);
      next.set(k, v);
      setParams(next, { replace: true });
   };

   return (
      <div className="flex h-full min-h-0 flex-col">
         <PageHeader
            title="else/ui 갤러리"
            actions={
               <>
                  <Select value={font} onValueChange={(v) => setParam('font', v)}>
                     <SelectTrigger aria-label="라틴 폰트" className="h-7 w-32">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="geist">Geist</SelectItem>
                        <SelectItem value="inter">Inter</SelectItem>
                     </SelectContent>
                  </Select>
                  <Select value={ko} onValueChange={(v) => setParam('ko', v)}>
                     <SelectTrigger aria-label="한글 폰트" className="h-7 w-36">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value="pretendard">Pretendard</SelectItem>
                        <SelectItem value="noto">Noto Sans KR</SelectItem>
                     </SelectContent>
                  </Select>
                  <DemoBadge />
               </>
            }
         />
         <div className="flex min-h-0 flex-1">
            <nav aria-label="갤러리 섹션" className="w-44 shrink-0 border-r border-border-subtle p-3">
               <ul className="flex flex-col gap-0.5">
                  {GALLERY_SECTIONS.map((s) => (
                     <li key={s.id}>
                        <a
                           href={`#${s.id}`}
                           className="text-body block rounded-control px-2 py-1.5 text-text-secondary outline-none hover:bg-surface-hover hover:text-text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                        >
                           {s.label}
                        </a>
                     </li>
                  ))}
               </ul>
            </nav>
            <div className="min-w-0 flex-1 overflow-auto" data-gallery-scroll>
               <BrandSection />
               <FontCompareSection />
               <ColorSection />
               <TypographySection />
               <PrimitivesSection />
               <LayoutSection />
               <PatternsSection />
            </div>
         </div>
      </div>
   );
}
