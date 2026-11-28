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
