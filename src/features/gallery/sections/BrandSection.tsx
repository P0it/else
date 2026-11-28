import { BrandLogo } from '@/brand/BrandLogo';
import { GallerySection, Specimen } from '@/features/gallery/GallerySection';

const SIZES = ['sm', 'md', 'lg'] as const;

function Surface({ theme, children, label }: { theme: 'dark' | 'light'; children: React.ReactNode; label: string }) {
   return (
      <div data-theme={theme} className="flex flex-col gap-4 rounded-card border border-border-subtle bg-surface p-6 text-text-primary">
         <div className="text-meta text-text-muted">{label}</div>
         {children}
      </div>
   );
}

export function BrandSection() {
   return (
      <GallerySection
         id="brand"
         title="브랜드 워드마크"
         evidence="OWNER-APPROVED: 이름 else., Primary 모노크롬, Signature Periwinkle 마침표, 4색 팔레트. PROPOSED: 크기·굵기·자간·라이트 시그니처 색. 현재 live text이며 최종 아웃라인 SVG는 승인 후 제작."
      >
         <div className="grid grid-cols-2 gap-4">
            {(['dark', 'light'] as const).map((theme) => (
               <Surface key={theme} theme={theme} label={theme === 'dark' ? 'Dark · Obsidian 계열 표면' : 'Light · Porcelain 계열 표면'}>
                  {(['primary', 'signature'] as const).map((variant) => (
                     <div key={variant} className="flex items-end gap-8">
                        <span className="text-meta w-16 text-text-secondary">{variant === 'primary' ? 'Primary' : 'Signature'}</span>
                        {SIZES.map((size) => (
                           <Specimen key={size} label={size}>
                              <BrandLogo variant={variant} size={size} />
                           </Specimen>
                        ))}
                     </div>
                  ))}
               </Surface>
            ))}
         </div>

         <div className="grid grid-cols-2 gap-4">
            <Surface theme="light" label="라이트 시그니처 마침표 후보 — 승인 필요">
               <div className="flex items-end gap-10">
                  <Specimen label="A · 원색 Periwinkle #A8B4FF (흰 표면 1.97:1, 비권장)">
                     <BrandLogo variant="signature" size="lg" periodColor="periwinkle" />
                  </Specimen>
                  <Specimen label="B · 파생 #5B6BDD (흰 표면 4.57:1, 제안)">
                     <BrandLogo variant="signature" size="lg" />
                  </Specimen>
               </div>
            </Surface>
            <Surface theme="dark" label="컨텍스트 · 사이드바 펼침 / 접힘 / 앱 시작">
               <div className="flex items-stretch gap-4">
                  <div className="flex w-(--shell-sidebar-width) flex-col gap-2 rounded-control bg-surface-sidebar p-3">
                     <BrandLogo variant="signature" size="md" />
                     <div className="text-meta text-text-muted">사이드바 244px</div>
                  </div>
                  <div className="flex w-(--shell-sidebar-width-icon) flex-col items-center gap-2 rounded-control bg-surface-sidebar py-3">
                     <BrandLogo variant="signature" size="sm" />
                  </div>
                  <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-control bg-canvas p-6">
                     <BrandLogo variant="signature" size="lg" />
                     <p className="text-body text-text-secondary">Imagine otherwise.</p>
                  </div>
               </div>
            </Surface>
         </div>

         <Specimen label="참조 · 핸드오프 시안 SVG (live text, 렌더 폰트는 시스템에 따라 다름 — 최종 아님)">
            <div className="flex gap-4">
               <img src="/brand-drafts/else-primary-draft.svg" alt="else. primary 시안" className="h-32 w-64 rounded-card" />
               <img src="/brand-drafts/else-signature-draft.svg" alt="else. signature 시안" className="h-32 w-64 rounded-card" />
            </div>
         </Specimen>
      </GallerySection>
   );
}
