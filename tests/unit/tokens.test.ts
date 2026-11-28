import fs from 'node:fs';
import { it, expect } from 'vitest';
import { DARK, LIGHT, TOKEN_EVIDENCE } from '@/design/tokens';

it('tokens.css contains every token for both themes', () => {
   const css = fs.readFileSync('src/design/tokens.css', 'utf8');
   for (const k of Object.keys(DARK)) expect(css, k).toContain(`--${k}:`);
   expect(Object.keys(LIGHT)).toEqual(Object.keys(DARK));
   expect(css).toContain('GENERATED');
});

it('brand colors are owner-approved and every token is labeled', () => {
   expect(TOKEN_EVIDENCE['brand-periwinkle']).toBe('OWNER-APPROVED');
   expect(TOKEN_EVIDENCE['brand-obsidian']).toBe('OWNER-APPROVED');
   for (const k of Object.keys(DARK)) expect(TOKEN_EVIDENCE[k as keyof typeof TOKEN_EVIDENCE]).toBeTruthy();
});

it('brand hex values are exactly the approved ones', () => {
   expect(DARK['brand-obsidian']).toBe('#121214');
   expect(DARK['brand-porcelain']).toBe('#F1F1EF');
   expect(DARK['brand-periwinkle']).toBe('#A8B4FF');
   expect(DARK['brand-graphite']).toBe('#292C33');
});

it('theme blocks are scoped by attribute so nested [data-theme] regions work', () => {
   const css = fs.readFileSync('src/design/tokens.css', 'utf8');
   expect(css).toMatch(/\[data-theme='light'\]\s*\{/);
   expect(css).toMatch(/:root,\s*\[data-theme='dark'\]\s*\{/);
   // shadcn slots must be re-declared in every theme scope (var() resolves where declared)
   expect(css).toMatch(/:root,\s*\[data-theme\]\s*\{[^}]*--background: var\(--surface\)/);
});

it('no semantic token name collides with a shadcn slot name', async () => {
   const { SHADCN_SLOTS, TOKEN_NAMES } = await import('@/design/tokens');
   const slots = new Set(Object.keys(SHADCN_SLOTS));
   const collisions = TOKEN_NAMES.filter((n) => slots.has(n));
   expect(collisions).toEqual([]);
});
