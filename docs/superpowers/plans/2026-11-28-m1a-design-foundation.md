# M1a else/ui Design Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (owner asked for no subagents). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A runnable Vite app at `D:\GitHub\else` whose `/gallery` route renders the complete else/ui foundation (tokens, typography, vendored primitives, BrandLogo, AppShell/Sidebar/PageHeader/Inspector, shared patterns) with Playwright screenshot baselines at 1440×900 and 1280×800, so the owner can approve the rendered design before M1b.

**Architecture:** Vite 8 SPA, React 19, Tailwind v4 with CSS-variable tokens. Circle's `components/ui` is vendored (MIT notice kept) into `src/ui/`; shell patterns are re-implemented in `src/layouts/`; product composites in `src/patterns/`; nothing in `src/features/` yet except route stubs. Semantic tokens live in one file and feed shadcn slot variables so vendored primitives restyle without edits. Gallery is an app route rendered with the same build and tokens.

**Tech Stack:** vite 8, react 19, typescript 5, tailwindcss 4 (+ @tailwindcss/vite), radix-ui primitives (as used by vendored files), class-variance-authority, tailwind-merge, lucide-react, react-router 7, geist / @fontsource-variable/inter / pretendard (npm, OFL), vitest, @playwright/test 1.65, @axe-core/playwright, eslint 9 flat config.

**Spec:** `else-handoff-v03/DESIGN.md`, `else-handoff-v03/DESIGN-AUDIT.md`, `else-handoff-v03/BRAND.md`, `else-handoff-v03/PRD.md` §5 §7 §8 §9, `DECISIONS.md` (D-001..D-007, Circle measurements).

## Global Constraints

- Brand name renders exactly `else.` (lowercase, trailing period); package/dir identifiers use `else`.
- Brand colors are fixed: Obsidian `#121214`, Porcelain `#F1F1EF`, Periwinkle `#A8B4FF`, Graphite `#292C33`. Only in `src/design/tokens.css`.
- Every interface token value is labeled `PROPOSED` unless it is one of the four brand colors (`OWNER-APPROVED`) or a Circle measured value explicitly reused (`SOURCE/MEASURED`).
- Dark theme first; light theme must exist as a token mapping and render in the gallery.
- No feature or pattern file may contain a raw color (`#`, `rgb(`, `oklch(`, `hsl(`), Tailwind arbitrary visual value (`text-[13px]`, `rounded-[…]`, `shadow-[…]`, `bg-[#…]`), or inline color style. Enforced by ESLint in Task 7.
- Primitive family is Radix only. No Base UI. No Next.js imports anywhere.
- Fixture data is labeled with a visible `Demo` chip; no fake metrics, progress, or integration status.
- Korean UI labels by default, with English string pairs tested in the gallery (long-label rows).
- No horizontal page overflow at 1280×800. Inspector collapses to a drawer below 1360px (PROPOSED breakpoint).
- Keep project runnable after every task: `pnpm dev`, `pnpm test`, `pnpm lint`, `pnpm typecheck` all succeed at each commit.
- Commit after every task with `Co-Authored-By: Claude Fable 5.1 <noreply@anthropic.com>`.
- Vendored Circle files keep an attribution header and `src/ui/NOTICE.md` records SHA `b0ba7ddcc3d0f4c16092236ca6a01b56c0614810`.

## Review Focus

1. A Korean label longer than the sidebar width (e.g. "크리에이티브 레이더 아카이브 보기") must truncate with ellipsis and expose the full text via `title`, not wrap or overflow. Test in Task 5.
2. Keyboard-only use: Tab from page load must reach sidebar nav, then header actions, then content, with a visible focus ring on every stop; `Ctrl+B` toggles the sidebar and focus stays on a focusable element. Test in Task 8.
3. `prefers-reduced-motion: reduce` must disable the sidebar width transition and any skeleton shimmer. Test in Task 8.
4. Light theme contrast: every text role on every surface meets WCAG AA (4.5:1 normal, 3:1 large/UI), and Periwinkle is never used as body text on light surfaces. Test in Task 3.
5. BrandLogo at `sm` size (sidebar collapsed state, 20px cap height) must keep the period visible and not clip; signature variant must only recolor the period, with identical geometry to primary. Test in Task 4.

---

## File Structure

```
D:\GitHub\else\
  package.json, pnpm-lock.yaml, vite.config.ts, tsconfig.json, tsconfig.node.json
  index.html
  eslint.config.js            # flat config + else/ui token rules (Task 7)
  playwright.config.ts        # projects: desktop-1440, desktop-1280 (Task 8)
  vitest.config.ts
  .prettierrc
  src/
    main.tsx                  # mounts <App/> with RouterProvider
    app/
      router.tsx              # routes: /, /today, /radar, /projects, /library, /jobs, /settings, /gallery/*
      App.tsx                 # ThemeProvider + AppShell outlet
    design/
      tokens.css              # :root[data-theme=dark|light] semantic tokens + brand section + shadcn slot mapping
      typography.css          # text role utilities (.text-meta .text-body .text-body-lg .text-section .text-page .text-display .text-mono)
      motion.css              # durations/easings + reduced-motion overrides
      fonts.css               # @font-face imports via npm packages, font-family CSS vars
      tokens.ts               # TS mirror of token names for tests/gallery (no values duplicated; reads CSS at runtime in tests)
      contrast.ts             # relative luminance + contrast ratio helpers
      theme-provider.tsx      # data-theme attr on <html>, persisted in localStorage key "else.theme"
    ui/                       # vendored Circle primitives (MIT) — modified only for import paths and next-themes removal
      NOTICE.md
      button.tsx badge.tsx input.tsx textarea.tsx label.tsx select.tsx checkbox.tsx switch.tsx tabs.tsx tooltip.tsx dialog.tsx alert-dialog.tsx sheet.tsx dropdown-menu.tsx context-menu.tsx popover.tsx command.tsx separator.tsx skeleton.tsx resizable.tsx sidebar.tsx progress.tsx toggle.tsx table.tsx avatar.tsx breadcrumb.tsx sonner.tsx
    lib/
      cn.ts                   # clsx + tailwind-merge
      use-mobile.ts           # from Circle hooks
    brand/
      BrandLogo.tsx           # variant primary|signature, size sm|md|lg, as link or static
      wordmark-candidates.ts  # font candidate list for the gallery comparison
    layouts/
      AppShell.tsx            # SidebarProvider + Sidebar + rounded content container (Circle pattern)
      AppSidebar.tsx          # BrandLogo + nav items + footer (theme toggle)
      PageHeader.tsx          # 40px row: title, count, actions slot; optional second 40px options row
      WorkspaceTabs.tsx       # Brief/Script/Storyboard/Production/Edit/Review tab strip
      Inspector.tsx           # right panel 320px (PROPOSED), drawer (<1360px) using Sheet
      SplitPane.tsx           # wrapper around resizable
    patterns/
      DemoBadge.tsx EmptyState.tsx ErrorState.tsx StatusChip.tsx MediaFrame.tsx
    features/
      stubs/StubPage.tsx      # EmptyState with Demo chip per route for M1a
      gallery/
        GalleryPage.tsx       # layout with section nav
        sections/BrandSection.tsx ColorSection.tsx TypographySection.tsx PrimitivesSection.tsx LayoutSection.tsx PatternsSection.tsx FontCompareSection.tsx
        fixtures.ts           # Korean/English strings, long labels
  tests/
    unit/contrast.test.ts  unit/tokens.test.ts  unit/brand-logo.test.tsx  unit/sidebar-truncation.test.tsx
    lint/eslint-token-rules.test.ts
    e2e/gallery.spec.ts  e2e/shell.spec.ts  e2e/a11y.spec.ts
    e2e/__screenshots__/      # baselines (committed)
  docs/
    audit/circle/…            # exists
    screenshots/m1a/          # exported PNGs for approval
  DECISIONS.md, README.md
```

---

### Task 1: Project scaffold

**Files:**
- Create: `package.json`, `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `index.html`, `src/main.tsx`, `src/app/App.tsx`, `src/app/router.tsx`, `vitest.config.ts`, `.prettierrc`, `README.md`
- Test: `tests/unit/smoke.test.ts`

**Interfaces:**
- Produces: `pnpm dev` (port 5173, host 127.0.0.1), `pnpm build`, `pnpm test` (vitest), `pnpm typecheck` (`tsc -b`), `pnpm lint` (placeholder eslint, completed in Task 7). Path alias `@/*` → `src/*`.

- [ ] **Step 1: Init project**

Run in `D:\GitHub\else`: `pnpm init`, then `pnpm add react@19 react-dom@19 react-router@7` and `pnpm add -D vite@8 @vitejs/plugin-react typescript@5 @types/react @types/react-dom vitest @testing-library/react @testing-library/jest-dom jsdom prettier`. Set `"type": "module"`, `"name": "else"`, `"private": true`. `.prettierrc`: 3-space tabs, single quotes, printWidth 100 (matches vendored Circle style).

- [ ] **Step 2: Write failing smoke test**

```ts
// tests/unit/smoke.test.ts
import { describe, it, expect } from 'vitest';
import { routes } from '@/app/router';
describe('router', () => {
   it('exposes gallery and six primary routes', () => {
      const paths = routes.map((r) => r.path);
      for (const p of ['/today', '/radar', '/projects', '/library', '/jobs', '/settings', '/gallery/*']) expect(paths).toContain(p);
   });
});
```

- [ ] **Step 3: Run test, expect FAIL** (`pnpm vitest run tests/unit/smoke.test.ts` → cannot resolve `@/app/router`)

- [ ] **Step 4: Implement** `vite.config.ts` (react plugin, alias, `server: { host: '127.0.0.1', port: 5173, strictPort: true }`), `vitest.config.ts` (jsdom, alias, setup file with jest-dom), `src/app/router.tsx` exporting `routes: RouteObject[]` and `router = createBrowserRouter(routes)`, `/` redirects to `/today`; each page element is a temporary `<div>` placeholder (replaced in Task 5). `src/main.tsx` renders `<RouterProvider router={router} />`.

- [ ] **Step 5: Run test, expect PASS; run `pnpm build` and `pnpm typecheck`, expect exit 0**

- [ ] **Step 6: Commit** `chore: scaffold else vite app`

---

### Task 2: Vendor Circle primitives

**Files:**
- Create: `src/ui/*.tsx` (list in File Structure), `src/ui/NOTICE.md`, `src/lib/cn.ts`, `src/lib/use-mobile.ts`
- Test: `tests/unit/vendored-ui.test.tsx`

**Interfaces:**
- Produces: shadcn-compatible exports (`Button`, `buttonVariants`, `Badge`, `Sidebar*`, `Tooltip*`, `Dialog*`, `Sheet*`, `Tabs*`, `ResizablePanelGroup/Panel/Handle`, `Command*`, `DropdownMenu*`, `Separator`, `Skeleton`, `Input`, `Textarea`, `Label`, `Select*`, `Checkbox`, `Switch`, `Progress`, `Toggle`, `Table*`, `Avatar*`, `Breadcrumb*`, `Toaster`). `cn(...inputs: ClassValue[]): string`. `useIsMobile(): boolean`.

- [ ] **Step 1: Install deps** matching vendored imports: `pnpm add @radix-ui/react-{slot,dialog,alert-dialog,dropdown-menu,context-menu,popover,tooltip,tabs,select,checkbox,switch,separator,progress,toggle,avatar,label} class-variance-authority clsx tailwind-merge lucide-react cmdk react-resizable-panels sonner`.

- [ ] **Step 2: Write failing test**

```tsx
// tests/unit/vendored-ui.test.tsx
import { render, screen } from '@testing-library/react';
import { Button } from '@/ui/button';
import { SidebarProvider, Sidebar, SidebarMenuButton } from '@/ui/sidebar';
it('button renders with data-slot and size xs class h-7', () => {
   render(<Button size="xs">저장</Button>);
   const b = screen.getByRole('button', { name: '저장' });
   expect(b.dataset.slot).toBe('button');
   expect(b.className).toContain('h-7');
});
it('sidebar menu button renders inside provider', () => {
   render(<SidebarProvider><Sidebar collapsible="icon"><SidebarMenuButton>오늘</SidebarMenuButton></Sidebar></SidebarProvider>);
   expect(screen.getByText('오늘')).toBeInTheDocument();
});
```

- [ ] **Step 3: Run, expect FAIL** (modules missing)

- [ ] **Step 4: Copy files** from `.reference/circle/components/ui/` to `src/ui/`, `hooks/use-mobile.ts` → `src/lib/use-mobile.ts`, `cn` → `src/lib/cn.ts` (drop LexoRank). Rewrite imports `@/lib/utils` → `@/lib/cn`, `@/hooks/use-mobile` → `@/lib/use-mobile`, `@/components/ui/x` → `@/ui/x`. In `sonner.tsx` replace `useTheme` from next-themes with `document.documentElement.dataset.theme` read (interface finalized in Task 3; for now default `'dark'`). Remove `'use client'` lines. Add header comment `// Vendored from ln-dev7/circle (MIT) @ b0ba7dd — see src/ui/NOTICE.md` to each file. Write `NOTICE.md` with MIT text, SHA, date, modification summary.

- [ ] **Step 5: Run test, expect PASS; `pnpm typecheck` exit 0**

- [ ] **Step 6: Commit** `feat(ui): vendor Circle shadcn primitives (MIT)`

---

### Task 3: Tokens, typography, fonts, theme provider

**Files:**
- Create: `src/design/tokens.css`, `src/design/typography.css`, `src/design/motion.css`, `src/design/fonts.css`, `src/design/tokens.ts`, `src/design/contrast.ts`, `src/design/theme-provider.tsx`, `src/design/index.css` (imports tailwind + the above)
- Modify: `src/main.tsx` (import `@/design/index.css`), `src/ui/sonner.tsx` (use `useTheme()`)
- Test: `tests/unit/contrast.test.ts`, `tests/unit/tokens.test.ts`

**Interfaces:**
- Produces: CSS vars (dark/light via `html[data-theme]`): `--canvas --sidebar --surface --surface-raised --surface-hover --surface-selected --border-subtle --border-strong --text-primary --text-secondary --text-muted --accent --accent-foreground --focus --success --warning --danger --brand-obsidian --brand-porcelain --brand-periwinkle --brand-graphite`; radii `--radius-control: 6px --radius-card: 8px --radius-media: 10px`; font vars `--font-sans --font-sans-ko --font-mono`; shadcn slots (`--background --foreground --card --popover --primary --secondary --muted --accent --destructive --border --input --ring --sidebar*`) mapped from the semantic set so vendored primitives pick them up; `@theme inline` exposes `--color-*` for Tailwind utilities (`bg-surface`, `text-text-muted`, etc.).
- Text roles (typography.css): `.text-meta` 12/16, `.text-body` 13/20, `.text-body-lg` 14/20, `.text-section` 16/24 w600, `.text-page` 22/28 w600 ls -0.01em, `.text-display` 32/38 w600 ls -0.02em, `.text-mono` 12/16 tabular. All PROPOSED.
- `contrast.ts`: `relativeLuminance(hex: string): number`, `contrastRatio(a: string, b: string): number`, `parseCssColor(value: string): string /* hex */` (supports `#rgb[a]`, `rgb()/rgba()`, and `color-mix` is NOT supported → tokens use hex or rgba only).
- `tokens.ts`: `export const DARK: Record<TokenName, string>` and `LIGHT` (literal values, single source for tests and gallery swatch labels; tokens.css is generated from these two objects by `scripts/gen-tokens.mjs` so values are never duplicated by hand), `export type TokenName`, `export const TOKEN_EVIDENCE: Record<TokenName, 'OWNER-APPROVED' | 'PROPOSED' | 'MEASURED'>`.
- `theme-provider.tsx`: `ThemeProvider({ children })`, `useTheme(): { theme: 'dark'|'light'; setTheme(t): void; toggle(): void }`; writes `document.documentElement.dataset.theme`; storage key `else.theme`; default `dark`.

Proposed dark values (PROPOSED unless noted): canvas `#0F0F11`, sidebar `#121214` (brand obsidian, OWNER-APPROVED hex reused), surface `#17171A`, surface-raised `#1D1D21`, surface-hover `rgba(241,241,239,0.05)`, surface-selected `rgba(241,241,239,0.09)`, border-subtle `rgba(241,241,239,0.08)`, border-strong `#292C33` (brand graphite), text-primary `#F1F1EF` (porcelain), text-secondary `#A6A6AB`, text-muted `#7A7A80`, accent `#A8B4FF` (periwinkle), accent-foreground `#121214`, focus `#A8B4FF`, success `#63C28E`, warning `#E2B45A`, danger `#EC6B63`.
Proposed light values: canvas `#F1F1EF`, sidebar `#E9E9E6`, surface `#FFFFFF`, surface-raised `#FFFFFF`, surface-hover `rgba(18,18,20,0.04)`, surface-selected `rgba(18,18,20,0.08)`, border-subtle `rgba(18,18,20,0.10)`, border-strong `#C9C9CE`, text-primary `#121214`, text-secondary `#55555B`, text-muted `#75757B`, accent `#5B6BDD` (derived; periwinkle fails AA on light), accent-foreground `#FFFFFF`, focus `#5B6BDD`, success `#1E8E55`, warning `#9A6B00`, danger `#C2362E`.

- [ ] **Step 1: Write failing contrast tests**

```ts
// tests/unit/contrast.test.ts
import { contrastRatio } from '@/design/contrast';
import { DARK, LIGHT } from '@/design/tokens';
const pairs = (t: typeof DARK) => [
   ['text-primary','surface',4.5],['text-secondary','surface',4.5],['text-muted','surface',4.5],
   ['text-primary','sidebar',4.5],['text-secondary','sidebar',4.5],['text-muted','sidebar',4.5],
   ['text-primary','surface-raised',4.5],['accent','surface',3],['focus','surface',3],
   ['success','surface',3],['warning','surface',3],['danger','surface',3],['accent-foreground','accent',4.5],
] as const;
describe.each([['dark',DARK],['light',LIGHT]])('%s theme contrast', (_n, t) => {
   it.each(pairs(t))('%s on %s ≥ %s', (fg, bg, min) => {
      expect(contrastRatio(t[fg], t[bg])).toBeGreaterThanOrEqual(min);
   });
});
it('light theme never uses periwinkle as text', () => {
   expect(LIGHT['accent'].toLowerCase()).not.toBe('#a8b4ff');
});
```
Note: for rgba tokens, `contrastRatio` composites over the paired background first.

- [ ] **Step 2: Write failing tokens test**

```ts
// tests/unit/tokens.test.ts
import fs from 'node:fs';
import { DARK, LIGHT, TOKEN_EVIDENCE } from '@/design/tokens';
it('tokens.css contains every token for both themes', () => {
   const css = fs.readFileSync('src/design/tokens.css','utf8');
   for (const k of Object.keys(DARK)) { expect(css).toContain(`--${k}:`); }
   expect(Object.keys(LIGHT)).toEqual(Object.keys(DARK));
});
it('brand colors are owner-approved and others labeled', () => {
   expect(TOKEN_EVIDENCE['brand-periwinkle']).toBe('OWNER-APPROVED');
   expect(Object.values(TOKEN_EVIDENCE).every(Boolean)).toBe(true);
});
```

- [ ] **Step 3: Run both, expect FAIL**

- [ ] **Step 4: Implement** `tokens.ts`, `contrast.ts`, `scripts/gen-tokens.mjs` (writes `tokens.css` with a `/* GENERATED from src/design/tokens.ts — do not edit */` header, both theme blocks, shadcn slot mapping, `@theme inline` block), add `"tokens": "node scripts/gen-tokens.mjs"` script and run it. Write `typography.css`, `motion.css` (`--duration-fast: 120ms --duration-base: 200ms --ease-standard: cubic-bezier(.2,0,0,1)`; `@media (prefers-reduced-motion: reduce) { * { transition-duration: 0.01ms !important; animation-duration: 0.01ms !important; } }`), `fonts.css` (import `geist/font/sans` CSS? — geist npm ships `geist/dist/fonts/geist-sans/*.woff2`; write `@font-face` for Geist Sans variable, `@fontsource-variable/inter`, `pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css`, local Noto Sans KR via `local()`; define `--font-sans: 'Geist Variable','Pretendard Variable',system-ui,sans-serif` and alternates `--font-sans-inter`, `--font-sans-ko-noto` for the comparison section). Install `pnpm add geist @fontsource-variable/inter pretendard @tailwindcss/vite tailwindcss`. Add tailwind plugin to vite config. Implement `theme-provider.tsx`; update `sonner.tsx` to use it.

- [ ] **Step 5: Adjust token values until contrast tests pass; record final values in DECISIONS.md D-004 with the ratios printed by the test**

- [ ] **Step 6: Run `pnpm test`, `pnpm typecheck`, `pnpm build` — all exit 0**

- [ ] **Step 7: Commit** `feat(design): semantic tokens, typography roles, fonts, theme provider`

---

### Task 4: BrandLogo

**Files:**
- Create: `src/brand/BrandLogo.tsx`, `src/brand/wordmark-candidates.ts`
- Test: `tests/unit/brand-logo.test.tsx`

**Interfaces:**
- Produces: `BrandLogo({ variant?: 'primary'|'signature'; size?: 'sm'|'md'|'lg'; href?: string; className?: string; fontFamily?: string /* gallery comparison only */ })`. Renders `<span role="img" aria-label="else.">` (or `<a aria-label="else. 홈">` when `href`) containing live text `else` + `<span data-period>` `.`. Size map (PROPOSED): sm 16px, md 22px, lg 40px font-size; weight 600; letter-spacing -0.04em; period color `var(--text-primary)` for primary, `var(--brand-periwinkle)` for signature on dark and `var(--accent)` on light.
- `WORDMARK_CANDIDATES: { id: string; label: string; fontFamily: string; license: 'OFL-1.1' }[]` = Geist, Inter, Pretendard, Noto Sans KR.

- [ ] **Step 1: Write failing tests**

```tsx
it('has accessible name else. and never capitalizes', () => {
   render(<BrandLogo />);
   expect(screen.getByRole('img', { name: 'else.' })).toHaveTextContent('else.');
});
it('signature only changes period color', () => {
   const { container: a } = render(<BrandLogo variant="primary" />);
   const { container: b } = render(<BrandLogo variant="signature" />);
   expect(a.querySelector('[data-period]')!.getAttribute('data-tone')).toBe('mono');
   expect(b.querySelector('[data-period]')!.getAttribute('data-tone')).toBe('periwinkle');
   expect(a.firstElementChild!.className).toBe(b.firstElementChild!.className);
});
it('renders as link when href provided', () => {
   render(<MemoryRouter><BrandLogo href="/today" /></MemoryRouter>);
   expect(screen.getByRole('link', { name: 'else. 홈' })).toHaveAttribute('href', '/today');
});
```

- [ ] **Step 2: Run, expect FAIL**
- [ ] **Step 3: Implement** with a CVA size map; classes only reference tokens.
- [ ] **Step 4: Run, expect PASS**
- [ ] **Step 5: Commit** `feat(brand): BrandLogo primary/signature with size variants`

---

### Task 5: Layouts, patterns, route stubs

**Files:**
- Create: `src/layouts/AppShell.tsx`, `AppSidebar.tsx`, `PageHeader.tsx`, `WorkspaceTabs.tsx`, `Inspector.tsx`, `SplitPane.tsx`; `src/patterns/DemoBadge.tsx`, `EmptyState.tsx`, `ErrorState.tsx`, `StatusChip.tsx`, `MediaFrame.tsx`; `src/features/stubs/StubPage.tsx`; `src/app/nav.ts`
- Modify: `src/app/router.tsx` (AppShell as layout route; stubs per path), `src/app/App.tsx`
- Test: `tests/unit/sidebar-truncation.test.tsx`, `tests/unit/patterns.test.tsx`

**Interfaces:**
- `NAV_ITEMS: { to: string; label: string; icon: LucideIcon }[]` = 오늘 `/today` (Sun), 크리에이티브 레이더 `/radar` (Radar), 프로젝트 `/projects` (FolderKanban), 라이브러리 `/library` (Images), 작업 `/jobs` (ListChecks), 설정 `/settings` (Settings). Plus footer item 갤러리 `/gallery` (SwatchBook) shown only when `import.meta.env.DEV`.
- `AppShell({ children })`: Circle pattern — `SidebarProvider` + `AppSidebar` + `<div class="h-svh p-2">` + rounded bordered `bg-surface` container with `rounded-[var(--radius-card)]`→ use utility `rounded-card`.
- `AppSidebar()`: `collapsible="icon"`, BrandLogo md in header (sm when collapsed), `SidebarMenuButton asChild` with `NavLink`, label `truncate` + `title`, footer theme toggle (`Switch` + label), `Ctrl+B` from vendored provider.
- `PageHeader({ title: string; count?: number; actions?: ReactNode; options?: ReactNode })`: first row 40px (MEASURED from Circle), optional second row 40px.
- `WorkspaceTabs({ value, onValueChange, tabs: {value,label,disabled?}[] })` wraps `Tabs`.
- `Inspector({ open, onOpenChange, title, children })`: ≥1360px fixed 320px right panel with `border-l border-border-subtle`; <1360px renders `Sheet side="right"`. Uses `window.matchMedia('(min-width: 1360px)')` via a small `useMediaQuery(query: string): boolean` in `src/lib/use-media-query.ts`.
- `SplitPane({ children, direction?, defaultSizes? })` wraps `ResizablePanelGroup`.
- `DemoBadge()` → `<Badge variant="outline">Demo</Badge>` with `aria-label="데모 데이터"`.
- `EmptyState({ icon?, title, description?, action? })`, `ErrorState({ title, detail?, onRetry? })`, `StatusChip({ status: 'planned'|'ready'|'waiting'|'imported'|'approved'|'failed'|'queued'|'running'|'succeeded'|'canceled'|'interrupted'; label?: string })` → icon + text (never color alone), `MediaFrame({ ratio: '16/9'|'9/16'|'1/1'; children })` with `rounded-media`.
- `StubPage({ title })` → `PageHeader` + `EmptyState` "M1b에서 구현 예정" + `DemoBadge`.

- [ ] **Step 1: Write failing tests**

```tsx
// tests/unit/sidebar-truncation.test.tsx
it('long korean label truncates and exposes title', () => {
   render(<MemoryRouter><AppShell><div/></AppShell></MemoryRouter>);
   const link = screen.getByRole('link', { name: '크리에이티브 레이더' });
   const label = link.querySelector('span:last-child')!;
   expect(label.className).toContain('truncate');
   expect(label).toHaveAttribute('title', '크리에이티브 레이더');
});
it('nav exposes six primary items and brand logo link', () => {
   render(<MemoryRouter><AppShell><div/></AppShell></MemoryRouter>);
   expect(screen.getAllByRole('link').filter(l => NAV_ITEMS.some(n => n.to === l.getAttribute('href')))).toHaveLength(6);
   expect(screen.getByRole('link', { name: 'else. 홈' })).toBeInTheDocument();
});
// tests/unit/patterns.test.tsx
it('StatusChip failed renders icon and text', () => {
   render(<StatusChip status="failed" />);
   const chip = screen.getByText('실패');
   expect(chip.parentElement!.querySelector('svg')).not.toBeNull();
});
it('DemoBadge has accessible label', () => { render(<DemoBadge/>); expect(screen.getByLabelText('데모 데이터')).toBeInTheDocument(); });
```

- [ ] **Step 2: Run, expect FAIL**
- [ ] **Step 3: Implement** all files; route stubs for the six paths; `/gallery/*` placeholder element until Task 6.
- [ ] **Step 4: Run tests, typecheck, build; `pnpm dev` and visually confirm shell at 1440 (manual check)**
- [ ] **Step 5: Commit** `feat(layout): AppShell, sidebar, page header, inspector, shared patterns`

---

### Task 6: Gallery route

**Files:**
- Create: `src/features/gallery/GalleryPage.tsx`, `sections/*.tsx`, `fixtures.ts`
- Modify: `src/app/router.tsx`

**Interfaces:**
- `GalleryPage` renders `PageHeader title="else/ui Gallery"` + left section nav (anchor links) + sections, each wrapped in `<section id aria-labelledby>`. Supports `?theme=light|dark` and `?font=geist|inter|pretendard|noto` query params to force theme/font (used by Playwright).
- Sections and required content:
  - `BrandSection`: primary/signature × dark/light surfaces × sm/md/lg; sidebar-compact context; collapsed (sm) context; app-start splash context (lg centered with tagline `Imagine otherwise.` in `.text-body text-text-secondary`); evidence note "live text, final paths pending".
  - `FontCompareSection`: each candidate from `WORDMARK_CANDIDATES` renders wordmark at md/lg plus a Korean+English paragraph in `.text-body` and `.text-meta`; shows family name and license; radio to set global `--font-sans` live.
  - `ColorSection`: swatch grid for every token in `DARK`/`LIGHT` with name, value, evidence label from `TOKEN_EVIDENCE`, and computed contrast vs `surface` using `contrastRatio`.
  - `TypographySection`: all text roles with Korean and English samples and size/line-height captions.
  - `PrimitivesSection`: Button (all variants × sizes × default/hover-hint/disabled/loading), Input (default, focus-visible hint, invalid, disabled), Select, Checkbox, Switch, Tabs, Badge, Tooltip trigger, Dialog trigger (opens real dialog), DropdownMenu trigger, Command (inline), Skeleton, Progress (labeled "데모 값"), Table (3 rows fixture + DemoBadge).
  - `LayoutSection`: PageHeader (1 row / 2 rows), WorkspaceTabs, Inspector open demo (inline framed at 900px wide), SplitPane demo, EmptyState, ErrorState (with retry button that only toasts "데모"), StatusChip all 11 statuses.
  - `PatternsSection`: MediaFrame 16/9, 9/16, 1/1 with placeholder gradient-free neutral surface and DemoBadge; long-label rows in Korean and English.
- `fixtures.ts`: `KO_LONG = '크리에이티브 레이더 아카이브에서 가져온 아주 긴 제목의 영상 프로젝트'`, `EN_LONG = 'A very long English title for a video project pulled from the Creative Radar archive'`.

- [ ] **Step 1: Implement sections** (no unit tests; Playwright covers it in Task 8).
- [ ] **Step 2: Run `pnpm dev`, open `/gallery`, fix layout issues at 1440 and 1280 manually; confirm no horizontal scrollbar.**
- [ ] **Step 3: `pnpm typecheck && pnpm build`, exit 0**
- [ ] **Step 4: Commit** `feat(gallery): in-app component gallery with brand, tokens, primitives, layouts`

---

### Task 7: ESLint token governance

**Files:**
- Create: `eslint.config.js`, `eslint/else-ui-rules.js` (local plugin with rule `no-raw-visual-values`)
- Test: `tests/lint/eslint-token-rules.test.ts`

**Interfaces:**
- Rule `else-ui/no-raw-visual-values` applies to `src/features/**`, `src/patterns/**`, `src/layouts/**`, `src/brand/**`. Reports: string literals / template literals / JSX className containing `#[0-9a-f]{3,8}` (not inside URL), `rgb(`/`rgba(`/`hsl(`/`oklch(`; Tailwind arbitrary classes matching `/(^|\s)(bg|text|border|ring|shadow|rounded|font|leading|tracking)-\[[^\]]+\]/` except `[var(--…)]`; JSX `style` props with keys `color|background|backgroundColor|borderColor|boxShadow|fontSize|borderRadius`. Allowed everywhere: `aspect-[…]`, `w-[…]`, `h-[…]`, `grid-cols-[…]` (geometry).
- Exempt dirs: `src/ui/**` (vendored), `src/design/**`.

- [ ] **Step 1: Write failing test** using `ESLint` class from `eslint` (`useFlatConfig`), linting inline code strings: `const a = <div className="bg-[#121214]"/>` → 1 error; `<div className="text-[13px]"/>` → 1 error; `<div style={{color:'#fff'}}/>` → 1 error; `<div className="bg-surface rounded-card aspect-[16/9]"/>` → 0 errors; file path under `src/ui/` with `#fff` → 0 errors.
- [ ] **Step 2: Run, expect FAIL** (plugin missing)
- [ ] **Step 3: Implement** `eslint.config.js` (typescript-eslint recommended, react-hooks, the local plugin, ignores `dist`, `.reference`), add `pnpm add -D eslint@9 typescript-eslint eslint-plugin-react-hooks @eslint/js globals`.
- [ ] **Step 4: Run test → PASS; run `pnpm lint` on the whole repo → 0 errors (fix any violations in layouts/patterns/gallery by converting to tokens/utilities)**
- [ ] **Step 5: Commit** `chore(lint): enforce else/ui token usage in feature code`

---

### Task 8: Playwright visual, keyboard, a11y baselines

**Files:**
- Create: `playwright.config.ts`, `tests/e2e/gallery.spec.ts`, `tests/e2e/shell.spec.ts`, `tests/e2e/a11y.spec.ts`, `tests/e2e/__screenshots__/**` (generated), `scripts/export-screenshots.mjs`
- Modify: `package.json` scripts: `"test:e2e": "playwright test"`, `"test:e2e:update": "playwright test --update-snapshots"` (documented as approval-only), `"screenshots": "node scripts/export-screenshots.mjs"`

**Interfaces:**
- Config: `webServer: { command: 'pnpm dev', url: 'http://127.0.0.1:5173', reuseExistingServer: true }`, projects `desktop-1440` `{ viewport: 1440×900 }` and `desktop-1280` `{ viewport: 1280×800 }`, `deviceScaleFactor: 1`, `colorScheme: 'dark'`, `reducedMotion: 'reduce'` for snapshots, `expect.toHaveScreenshot: { maxDiffPixelRatio: 0.002, animations: 'disabled' }`, `fullPage: false`.

- [ ] **Step 1: Write specs**

```ts
// gallery.spec.ts — for theme of ['dark','light'] and section of ['brand','font','color','type','primitives','layout','patterns']
test(`gallery ${section} ${theme}`, async ({ page }) => {
   await page.goto(`/gallery?theme=${theme}#${section}`);
   await page.waitForFunction(() => document.fonts.status === 'ready');
   await expect(page.locator(`#${section}`)).toHaveScreenshot();
});
test('no horizontal overflow', async ({ page }) => {
   await page.goto('/gallery'); 
   expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
});
// shell.spec.ts
test('tab order and focus ring', async ({ page }) => {
   await page.goto('/today');
   const stops: string[] = [];
   for (let i = 0; i < 9; i++) { await page.keyboard.press('Tab'); stops.push(await page.evaluate(() => (document.activeElement as HTMLElement)?.getAttribute('aria-label') ?? (document.activeElement as HTMLElement)?.textContent?.trim() ?? '')); }
   expect(stops.slice(0, 7)).toEqual(['else. 홈', '오늘', '크리에이티브 레이더', '프로젝트', '라이브러리', '작업', '설정']);
   const ring = await page.evaluate(() => getComputedStyle(document.activeElement!).boxShadow);
   expect(ring).not.toBe('none');
});
test('ctrl+b collapses sidebar and keeps focus', async ({ page }) => {
   await page.goto('/today'); await page.keyboard.press('Tab'); await page.keyboard.press('Control+b');
   await expect(page.locator('[data-slot="sidebar"]')).toHaveAttribute('data-state', 'collapsed');
   expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
   await expect(page).toHaveScreenshot('shell-collapsed.png');
});
test('reduced motion disables sidebar transition', async ({ page }) => {
   await page.emulateMedia({ reducedMotion: 'reduce' }); await page.goto('/today');
   const d = await page.locator('[data-slot="sidebar"] > div').first().evaluate(el => getComputedStyle(el).transitionDuration);
   expect(parseFloat(d)).toBeLessThanOrEqual(0.01);
});
test('inspector becomes drawer at 1280', async ({ page }, info) => { /* open LayoutSection inspector demo; assert role=dialog present only in desktop-1280 project */ });
// a11y.spec.ts — AxeBuilder on /gallery (dark, light) and /today; expect violations with impact serious|critical to be []
```

- [ ] **Step 2: Install** `pnpm add -D @playwright/test@1.65.1 @axe-core/playwright`; `pnpm exec playwright install chromium`.
- [ ] **Step 3: Run `pnpm test:e2e` once to generate baselines (first run writes snapshots); review every PNG in `tests/e2e/__screenshots__` by opening them; fix real defects, re-run until functional assertions pass.**
- [ ] **Step 4: `scripts/export-screenshots.mjs`** copies full-page `/gallery` and `/today` captures at both viewports × both themes into `docs/screenshots/m1a/` for the approval message.
- [ ] **Step 5: Run `pnpm test && pnpm lint && pnpm typecheck && pnpm test:e2e` — all green**
- [ ] **Step 6: Commit** `test(e2e): visual, keyboard, a11y baselines for M1a`

---

### Task 9: Documentation and approval package

**Files:**
- Modify: `README.md` (setup: pnpm install, playwright install, scripts, FFmpeg note), `DECISIONS.md` (M1a section: final token values with contrast ratios, font comparison observations, test results, open items)
- Create: `docs/screenshots/m1a/README.md` listing each PNG and what to inspect

- [ ] **Step 1: Write docs; copy the four approval screenshots into the final message to the owner.**
- [ ] **Step 2: Commit** `docs: M1a approval package`
- [ ] **Step 3: Present to owner**: rendered screenshots, font comparison, token evidence table, what is unverified (Linear live values, final wordmark paths), and ask for approval of (a) font choice, (b) token values, (c) go to M1b.
