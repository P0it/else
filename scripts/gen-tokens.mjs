// Generates src/design/tokens.css from src/design/tokens.ts (Node 24 type-stripping).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const { DARK, LIGHT, SCALE, SHADCN_SLOTS, TOKEN_EVIDENCE } = await import('../src/design/tokens.ts');

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../src/design/tokens.css');

const block = (set) =>
   Object.entries(set)
      .map(([k, v]) => `   --${k}: ${v}; /* ${TOKEN_EVIDENCE[k]} */`)
      .join('\n');

const scale = Object.entries(SCALE)
   .map(([k, v]) => `   --${k}: ${v};`)
   .join('\n');

const slots = Object.entries(SHADCN_SLOTS)
   .map(([k, v]) => `   --${k}: ${v};`)
   .join('\n');

const themeInline = [
   ...Object.keys(DARK).map((k) => `   --color-${k}: var(--${k});`),
   ...Object.keys(SHADCN_SLOTS).map((k) => `   --color-${k}: var(--${k});`),
   `   --radius-control: var(--radius-control);`,
   `   --radius-card: var(--radius-card);`,
   `   --radius-media: var(--radius-media);`,
   `   --radius-sm: 4px;`,
   `   --radius-md: var(--radius-control);`,
   `   --radius-lg: var(--radius-card);`,
   `   --radius-xl: 12px;`,
   `   --font-sans: var(--font-sans);`,
   `   --font-mono: var(--font-mono);`,
].join('\n');

const css = `/* GENERATED from src/design/tokens.ts by scripts/gen-tokens.mjs — do not edit by hand. Run: pnpm tokens */
/* Evidence: OWNER-APPROVED = BRAND.md palette; MEASURED = Circle demo measurement; PROPOSED = else/ui adaptation (pending approval). */

:root,
[data-theme='dark'] {
   color-scheme: dark;
${block(DARK)}
${scale}
}

[data-theme='light'] {
   color-scheme: light;
${block(LIGHT)}
}

/* shadcn slot mapping — vendored primitives in src/ui consume these.
   Re-declared in every theme scope so nested [data-theme] regions resolve their own values. */
:root,
[data-theme] {
${slots}
}

@theme inline {
${themeInline}
}
`;

writeFileSync(out, css);
console.log(`wrote ${path.relative(process.cwd(), out)} (${Object.keys(DARK).length} tokens × 2 themes)`);
