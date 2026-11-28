import { GallerySection } from '@/features/gallery/GallerySection';
import { EN_PARAGRAPH, KO_PARAGRAPH } from '@/features/gallery/fixtures';
import { cn } from '@/lib/cn';

const ROLES = [
   { cls: 'text-display', spec: '32 / 38 · 600 · -0.02em', use: '드문 에디토리얼 헤딩' },
   { cls: 'text-page', spec: '22 / 28 · 600 · -0.01em', use: '페이지 제목' },
   { cls: 'text-section', spec: '16 / 24 · 600', use: '섹션 제목' },
   { cls: 'text-body-lg', spec: '14 / 20 · 400', use: '내비게이션, 컨트롤 라벨' },
   { cls: 'text-body', spec: '13 / 20 · 400', use: '기본 본문' },
   { cls: 'text-meta', spec: '12 / 16 · 400', use: '메타데이터, 캡션' },
   { cls: 'text-mono', spec: '12 / 16 · mono · tabular', use: '타임코드, 해시, 수치' },
] as const;

export function TypographySection() {
   return (
      <GallerySection
         id="type"
         title="타이포그래피"
         evidence="PROPOSED. DESIGN.md 범위(12 메타 / 13–14 본문 / 16 섹션 / 22–26 페이지 / 32 드문 헤딩)에서 선택. Circle 실측: 사이드바 14/20, 그룹 라벨 12/16, 버튼 14/20 weight 500."
      >
         <div className="flex flex-col divide-y divide-border-subtle rounded-card border border-border-subtle">
            {ROLES.map((r) => (
               <div key={r.cls} className="grid grid-cols-[180px_1fr] items-baseline gap-6 px-5 py-4">
                  <div className="flex flex-col gap-0.5">
                     <span className="text-mono text-text-primary">.{r.cls}</span>
                     <span className="text-meta text-text-muted">{r.spec}</span>
                     <span className="text-meta text-text-muted">{r.use}</span>
                  </div>
                  <div className="flex min-w-0 flex-col gap-1">
                     <p className={cn(r.cls, 'truncate')}>
                        {r.cls === 'text-mono' ? '00:01:04.20 · sha256 9f2c…a1 · 1920×1080' : '오늘 이어서 할 작업 · Imagine otherwise.'}
                     </p>
                     {(r.cls === 'text-body' || r.cls === 'text-body-lg' || r.cls === 'text-meta') && (
                        <>
                           <p className={cn(r.cls, 'text-text-secondary')}>{KO_PARAGRAPH}</p>
                           <p className={cn(r.cls, 'text-text-secondary')}>{EN_PARAGRAPH}</p>
                        </>
                     )}
                  </div>
               </div>
            ))}
         </div>
         <div className="grid grid-cols-3 gap-4">
            <p className="text-body text-text-primary">text-primary — 주요 텍스트</p>
            <p className="text-body text-text-secondary">text-secondary — 보조 텍스트</p>
            <p className="text-body text-text-muted">text-muted — 메타/비활성 힌트</p>
         </div>
      </GallerySection>
   );
}
