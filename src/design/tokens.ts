/**
 * else/ui semantic tokens — single source of truth.
 * `src/design/tokens.css` is GENERATED from this file by `pnpm tokens` (scripts/gen-tokens.mjs).
 *
 * Evidence labels:
 *  - OWNER-APPROVED: brand palette from BRAND.md (user-selected).
 *  - MEASURED: value reused from Circle public demo measurement (docs/audit/circle).
 *  - PROPOSED: our adaptation; not a Linear/Circle specification. Pending rendered approval.
 */

export const TOKEN_NAMES = [
   // brand (OWNER-APPROVED)
   'brand-obsidian',
   'brand-porcelain',
   'brand-periwinkle',
   'brand-graphite',
   // signature wordmark period (dark = periwinkle, light = PROPOSED derived mapping)
   'brand-signature',
   // surfaces
   'canvas',
   'surface-sidebar',
   'surface',
   'surface-raised',
   'surface-hover',
   'surface-selected',
   // borders
   'border-subtle',
   'border-strong',
   // text
   'text-primary',
   'text-secondary',
   'text-muted',
   // accent & focus
   'accent-primary',
   'accent-primary-foreground',
   'focus',
   // status
   'success',
   'warning',
   'danger',
   // solid fill for destructive buttons (white label must pass AA)
   'danger-solid',
   // modal scrim behind dialogs / sheets
   'overlay',
] as const;

export type TokenName = (typeof TOKEN_NAMES)[number];
export type TokenSet = Record<TokenName, string>;
export type Evidence = 'OWNER-APPROVED' | 'MEASURED' | 'PROPOSED';

const BRAND = {
   'brand-obsidian': '#121214',
   'brand-porcelain': '#F1F1EF',
   'brand-periwinkle': '#A8B4FF',
   'brand-graphite': '#292C33',
} as const;

export const DARK: TokenSet = {
   ...BRAND,
   'brand-signature': '#A8B4FF',
   canvas: '#0F0F11',
   'surface-sidebar': '#121214',
   surface: '#17171A',
   'surface-raised': '#1D1D21',
   'surface-hover': 'rgba(241,241,239,0.05)',
   'surface-selected': 'rgba(241,241,239,0.09)',
   'border-subtle': 'rgba(241,241,239,0.08)',
   'border-strong': '#3A3D45',
   'text-primary': '#F1F1EF',
   'text-secondary': '#A6A6AB',
   'text-muted': '#85858B',
   'accent-primary': '#A8B4FF',
   'accent-primary-foreground': '#121214',
   focus: '#A8B4FF',
   success: '#63C28E',
   warning: '#E2B45A',
   danger: '#EC6B63',
   'danger-solid': '#C2362E',
   overlay: 'rgba(0,0,0,0.6)',
};

export const LIGHT: TokenSet = {
   ...BRAND,
   'brand-signature': '#5B6BDD',
   canvas: '#F1F1EF',
   'surface-sidebar': '#E9E9E6',
   surface: '#FFFFFF',
   'surface-raised': '#FFFFFF',
   'surface-hover': 'rgba(18,18,20,0.04)',
   'surface-selected': 'rgba(18,18,20,0.08)',
   'border-subtle': 'rgba(18,18,20,0.10)',
   'border-strong': '#C9C9CE',
   'text-primary': '#121214',
   'text-secondary': '#55555B',
   'text-muted': '#66666C',
   'accent-primary': '#4F5FD6',
   'accent-primary-foreground': '#FFFFFF',
   focus: '#4F5FD6',
   success: '#1E8E55',
   warning: '#9A6B00',
   danger: '#C2362E',
   'danger-solid': '#C2362E',
   overlay: 'rgba(18,18,20,0.32)',
};

export const TOKEN_EVIDENCE: Record<TokenName, Evidence> = {
   'brand-obsidian': 'OWNER-APPROVED',
   'brand-porcelain': 'OWNER-APPROVED',
   'brand-periwinkle': 'OWNER-APPROVED',
   'brand-graphite': 'OWNER-APPROVED',
   'brand-signature': 'PROPOSED', // dark value = approved periwinkle; light mapping pending approval (BRAND.md §4)
   canvas: 'PROPOSED',
   'surface-sidebar': 'PROPOSED', // reuses brand obsidian hex
   surface: 'PROPOSED',
   'surface-raised': 'PROPOSED',
   'surface-hover': 'PROPOSED',
   'surface-selected': 'PROPOSED',
   'border-subtle': 'PROPOSED',
   'border-strong': 'PROPOSED', // graphite #292C33 measured 1.28:1 on surface (too faint for input borders); lifted to #3A3D45
   'text-primary': 'PROPOSED', // reuses brand porcelain hex in dark
   'text-secondary': 'PROPOSED',
   'text-muted': 'PROPOSED',
   'accent-primary': 'PROPOSED', // dark = brand periwinkle; light derived for AA
   'accent-primary-foreground': 'PROPOSED',
   focus: 'PROPOSED',
   success: 'PROPOSED',
   warning: 'PROPOSED',
   danger: 'PROPOSED',
   'danger-solid': 'PROPOSED',
   overlay: 'PROPOSED',
};

/** Non-color scale tokens (PROPOSED). Radii: control 6, card 8, media 10 — DESIGN.md ranges. */
export const SCALE = {
   'radius-control': '6px',
   'radius-card': '8px',
   'radius-media': '10px',
   'shell-sidebar-width': '244px', // MEASURED (Circle demo) — starting point
   'shell-sidebar-width-icon': '48px', // SOURCE (Circle 3rem)
   'header-row': '40px', // MEASURED (Circle header row)
   'inspector-width': '320px', // PROPOSED
   'duration-fast': '120ms',
   'duration-base': '200ms',
   'ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
} as const;

/** Map else/ui semantic tokens onto shadcn slot variables so vendored primitives restyle untouched. */
export const SHADCN_SLOTS: Record<string, string> = {
   background: 'var(--surface)',
   foreground: 'var(--text-primary)',
   card: 'var(--surface-raised)',
   'card-foreground': 'var(--text-primary)',
   popover: 'var(--surface-raised)',
   'popover-foreground': 'var(--text-primary)',
   primary: 'var(--text-primary)',
   'primary-foreground': 'var(--surface)',
   secondary: 'var(--surface-selected)',
   'secondary-foreground': 'var(--text-primary)',
   muted: 'var(--surface-hover)',
   'muted-foreground': 'var(--text-muted)',
   accent: 'var(--surface-selected)',
   'accent-foreground': 'var(--text-primary)',
   destructive: 'var(--danger-solid)',
   'destructive-foreground': 'var(--text-primary)',
   border: 'var(--border-subtle)',
   input: 'var(--border-strong)',
   ring: 'var(--focus)',
   container: 'var(--surface)',
   sidebar: 'var(--surface-sidebar)',
   'sidebar-foreground': 'var(--text-primary)',
   'sidebar-primary': 'var(--accent-primary)',
   'sidebar-primary-foreground': 'var(--accent-primary-foreground)',
   'sidebar-accent': 'var(--surface-selected)',
   'sidebar-accent-foreground': 'var(--text-primary)',
   'sidebar-border': 'var(--border-subtle)',
   'sidebar-ring': 'var(--focus)',
};
