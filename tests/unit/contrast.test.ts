import { describe, it, expect } from 'vitest';
import { contrastRatio } from '@/design/contrast';
import { DARK, LIGHT, type TokenName } from '@/design/tokens';

type Pair = readonly [TokenName, TokenName, number];
const pairs: readonly Pair[] = [
   ['text-primary', 'surface', 4.5],
   ['text-secondary', 'surface', 4.5],
   ['text-muted', 'surface', 4.5],
   ['text-primary', 'sidebar', 4.5],
   ['text-secondary', 'sidebar', 4.5],
   ['text-muted', 'sidebar', 4.5],
   ['text-primary', 'surface-raised', 4.5],
   ['text-secondary', 'surface-raised', 4.5],
   ['accent', 'surface', 3],
   ['focus', 'surface', 3],
   ['success', 'surface', 3],
   ['warning', 'surface', 3],
   ['danger', 'surface', 3],
   ['accent-foreground', 'accent', 4.5],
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
   expect(LIGHT['accent'].toLowerCase()).not.toBe('#a8b4ff');
});

it('contrastRatio composites rgba foreground over background', () => {
   expect(contrastRatio('rgba(255,255,255,0)', '#000000')).toBeCloseTo(1, 5);
   expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 1);
});
