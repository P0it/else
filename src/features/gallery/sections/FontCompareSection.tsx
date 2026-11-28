import { BrandLogo } from '@/brand/BrandLogo';
import { WORDMARK_CANDIDATES } from '@/brand/wordmark-candidates';
import { GallerySection, Specimen } from '@/features/gallery/GallerySection';
import { EN_PARAGRAPH, KO_PARAGRAPH, MIXED_LINE } from '@/features/gallery/fixtures';

const LATIN = WORDMARK_CANDIDATES.filter((c) => c.role === 'latin');
const KOREAN = WORDMARK_CANDIDATES.filter((c) => c.role === 'korean');

// Wordmark specimen matrix. Inline weight/tracking is a documented gallery-only exception (comparison specimens, not product UI).
const WEIGHTS = [500, 600, 700] as const;
const TRACKING = ['-0.02em', '-0.04em', '-0.06em'] as const;

export function FontCompareSection() {
   return (
      <GallerySection
         id="font"
         title="폰트 비교"
         evidence="모두 OFL-1.1, npm 패키지 자체 호스팅(Noto Sans KR만 로컬 시스템 폰트). 기본 조합 후보: Geist + Pretendard. 상단 셀렉터로 앱 전체 폰트를 바꿔 볼 수 있습니다."
      >
         {LATIN.map((font) => (
            <div key={font.id} className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-5">
               <div className="flex items-baseline justify-between">
                  <h3 className="text-section">{font.label}</h3>
                  <span className="text-meta text-text-muted">
                     {font.source} · {font.license}
                  </span>
               </div>
               <div className="grid grid-cols-3 gap-x-6 gap-y-4">
                  {WEIGHTS.map((w) =>
                     TRACKING.map((t) => (
                        <Specimen key={`${w}${t}`} label={`weight ${w} · tracking ${t}`}>
                           <BrandLogo variant="signature" size="lg" fontFamily={font.fontFamily} style={{ fontWeight: w, letterSpacing: t }} />
                        </Specimen>
                     ))
                  )}
               </div>
               <div className="grid grid-cols-2 gap-6 border-t border-border-subtle pt-4">
                  <Specimen label="UI 본문 13/20 (영문)">
                     <p className="text-body" style={{ fontFamily: font.fontFamily }}>
                        {EN_PARAGRAPH}
                     </p>
                  </Specimen>
                  <Specimen label="UI 메타 12/16 · 숫자">
                     <p className="text-meta tabular-nums" style={{ fontFamily: font.fontFamily }}>
                        00:04.20 · 1920×1080 · 24fps · v3 · 0123456789
                     </p>
                  </Specimen>
               </div>
            </div>
         ))}

         <div className="grid grid-cols-2 gap-4">
            {KOREAN.map((font) => (
               <div key={font.id} className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-5">
                  <div className="flex items-baseline justify-between">
                     <h3 className="text-section" style={{ fontFamily: font.fontFamily }}>
                        {font.label}
                     </h3>
                     <span className="text-meta text-text-muted">
                        {font.source} · {font.license}
                     </span>
                  </div>
                  <Specimen label="본문 13/20">
                     <p className="text-body" style={{ fontFamily: font.fontFamily }}>
                        {KO_PARAGRAPH}
                     </p>
                  </Specimen>
                  <Specimen label="섹션 16/24 · 페이지 22/28">
                     <p className="text-section" style={{ fontFamily: font.fontFamily }}>
                        크리에이티브 레이더
                     </p>
                     <p className="text-page" style={{ fontFamily: font.fontFamily }}>
                        오늘 이어서 할 작업
                     </p>
                  </Specimen>
                  <Specimen label="혼합 (한·영·숫자)">
                     <p className="text-body" style={{ fontFamily: `'Geist Variable', ${font.fontFamily}` }}>
                        {MIXED_LINE}
                     </p>
                  </Specimen>
               </div>
            ))}
         </div>
      </GallerySection>
   );
}
