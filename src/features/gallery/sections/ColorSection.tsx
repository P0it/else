import { contrastRatio } from '@/design/contrast';
import { DARK, LIGHT, SCALE, TOKEN_EVIDENCE, TOKEN_NAMES, type TokenName, type TokenSet } from '@/design/tokens';
import { GallerySection } from '@/features/gallery/GallerySection';
import { cn } from '@/lib/cn';

const TEXTLIKE = new Set<TokenName>([
   'text-primary',
   'text-secondary',
   'text-muted',
   'accent-primary',
   'focus',
   'success',
   'warning',
   'danger',
   'brand-signature',
   'brand-periwinkle',
   'brand-porcelain',
   'brand-obsidian',
   'border-strong',
   'border-subtle',
]);

function Swatch({ name, set, theme }: { name: TokenName; set: TokenSet; theme: 'dark' | 'light' }) {
   const value = set[name];
   const ratio = TEXTLIKE.has(name) ? contrastRatio(value, set.surface) : null;
   const evidence = TOKEN_EVIDENCE[name];
   return (
      <div className="flex items-center gap-3 rounded-control border border-border-subtle p-2">
         {/* style value is a pure token reference — allowed by else-ui lint rule */}
         <div className="size-9 shrink-0 rounded-control border border-border-subtle" style={{ background: `var(--${name})` }} />
         <div className="flex min-w-0 flex-col">
            <span className="text-body truncate font-medium">--{name}</span>
            <span className="text-mono text-text-secondary">{value}</span>
         </div>
         <div className="ml-auto flex shrink-0 flex-col items-end gap-0.5">
            <span
               className={cn(
                  'text-meta rounded-control px-1.5',
                  evidence === 'OWNER-APPROVED' ? 'bg-surface-selected text-text-primary' : 'text-text-muted'
               )}
            >
               {evidence}
            </span>
            {ratio !== null && (
               <span className="text-mono text-text-muted" title={`${theme} surface 대비`}>
                  {ratio.toFixed(2)}:1
               </span>
            )}
         </div>
      </div>
   );
}

export function ColorSection() {
   return (
      <GallerySection
         id="color"
         title="컬러 토큰"
         evidence="단일 소스 src/design/tokens.ts → tokens.css 생성. 대비는 각 테마의 surface 기준(WCAG). 브랜드 4색만 OWNER-APPROVED이고 나머지 인터페이스 토큰은 PROPOSED입니다."
      >
         <div className="grid grid-cols-2 gap-4">
            {(
               [
                  ['dark', DARK],
                  ['light', LIGHT],
               ] as const
            ).map(([theme, set]) => (
               <div key={theme} data-theme={theme} className="flex flex-col gap-2 rounded-card border border-border-subtle bg-surface p-4 text-text-primary">
                  <h3 className="text-section">{theme === 'dark' ? 'Dark' : 'Light'}</h3>
                  {TOKEN_NAMES.map((name) => (
                     <Swatch key={name} name={name} set={set} theme={theme} />
                  ))}
               </div>
            ))}
         </div>
         <div className="rounded-card border border-border-subtle p-4">
            <h3 className="text-section mb-2">스케일 토큰</h3>
            <dl className="grid grid-cols-4 gap-x-6 gap-y-2">
               {Object.entries(SCALE).map(([k, v]) => (
                  <div key={k} className="flex flex-col">
                     <dt className="text-meta text-text-muted">--{k}</dt>
                     <dd className="text-mono">{v}</dd>
                  </div>
               ))}
            </dl>
         </div>
      </GallerySection>
   );
}
