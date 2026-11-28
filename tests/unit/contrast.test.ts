import { describe, it, expect } from 'vitest';
import { contrastRatio } from '@/design/contrast';
import { DARK, LIGHT, type TokenName } from '@/design/tokens';

type Pair = readonly [TokenName, TokenName, number];
const pairs: readonly Pair[] = [
   ['text-primary', 'surface', 4.5],
   ['text-secondary', 'surface', 4.5],
   ['text-muted', 'surface', 4.5],
   ['text-primary', 'surface-sidebar', 4.5],
   ['text-secondary', 'surface-sidebar', 4.5],
   ['text-muted', 'surface-sidebar', 4.5],
   ['text-primary', 'surface-raised', 4.5],
   ['text-secondary', 'surface-raised', 4.5],
   ['accent-primary', 'surface', 3],
   ['focus', 'surface', 3],
   ['success', 'surface', 3],
   ['warning', 'surface', 3],
   ['danger', 'surface', 3],
   ['accent-primary-foreground', 'accent-primary', 4.5],
   ['border-strong', 'surface', 1.5],
];

describe.each([
   ['dark', DARK],
   ['light', LIGHT],
] as const)('%s theme contrast', (_name, t) => {
   it.each(pairs)('%s on %s >= %s', (fg, bg, min) => {
      const ratio = contrastRatio(t[fg], t[bg]);
      expect(ratio, `${fg} on ${bg} = ${ratio.toFixed(2)}`).toBeGreaterThanOrEqual(min);
   });
});

it('light theme never uses periwinkle as accent text', () => {
   expect(LIGHT['accent-primary'].toLowerCase()).not.toBe('#a8b4ff');
});

it('contrastRatio composites rgba foreground over background', () => {
   expect(contrastRatio('rgba(255,255,255,0)', '#000000')).toBeCloseTo(1, 5);
   expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
});

describe.each([
   ['dark', DARK],
   ['light', LIGHT],
] as const)('%s signature period', (_n, t) => {
   it('brand-signature period meets 3:1 graphic contrast on surface and sidebar', () => {
      expect(contrastRatio(t['brand-signature'], t['surface'])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(t['brand-signature'], t['surface-sidebar'])).toBeGreaterThanOrEqual(3);
   });
});

it('dark signature period is exactly brand periwinkle', () => {
   expect(DARK['brand-signature']).toBe('#A8B4FF');
});

describe.each([
   ['dark', DARK],
   ['light', LIGHT],
] as const)('%s destructive button', (_n, t) => {
   it('white label on danger-solid meets 4.5:1', () => {
      expect(contrastRatio('#FFFFFF', t['danger-solid'])).toBeGreaterThanOrEqual(4.5);
   });
});

describe.each([
   ['dark', DARK],
   ['light', LIGHT],
] as const)('%s active nav item', (_n, t) => {
   it('accent-primary text on selected sidebar item meets 4.5:1', async () => {
      const { composite, parseCssColor, toHex } = await import('@/design/contrast');
      const activeBg = toHex(composite(parseCssColor(t['surface-selected']), parseCssColor(t['surface-sidebar'])));
      expect(contrastRatio(t['accent-primary'], activeBg)).toBeGreaterThanOrEqual(4.5);
   });
});

describe.each([
   ['dark', DARK],
   ['light', LIGHT],
] as const)('%s muted text on selected surfaces', (_n, t) => {
   it.each(['surface', 'surface-sidebar'] as const)('text-muted on surface-selected over %s meets 4.5:1', async (base) => {
      const { composite, parseCssColor, toHex } = await import('@/design/contrast');
      const bg = toHex(composite(parseCssColor(t['surface-selected']), parseCssColor(t[base])));
      expect(contrastRatio(t['text-muted'], bg)).toBeGreaterThanOrEqual(4.5);
   });
});
