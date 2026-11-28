/** WCAG 2.x relative luminance / contrast helpers. Supports #rgb, #rrggbb, #rrggbbaa, rgb(), rgba(). */

export type RGBA = { r: number; g: number; b: number; a: number };

export function parseCssColor(value: string): RGBA {
   const v = value.trim().toLowerCase();
   if (v.startsWith('#')) {
      let hex = v.slice(1);
      if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((c) => c + c).join('');
      if (hex.length !== 6 && hex.length !== 8) throw new Error(`Unsupported hex color: ${value}`);
      const n = (i: number) => parseInt(hex.slice(i, i + 2), 16);
      return { r: n(0), g: n(2), b: n(4), a: hex.length === 8 ? n(6) / 255 : 1 };
   }
   const m = v.match(/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*(?:[,/]\s*([\d.]+%?)\s*)?\)$/);
   if (m) {
      const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
      return { r: +m[1], g: +m[2], b: +m[3], a };
   }
   throw new Error(`Unsupported color syntax (use hex or rgb/rgba): ${value}`);
}

export function toHex({ r, g, b }: RGBA): string {
   const h = (n: number) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, '0');
   return `#${h(r)}${h(g)}${h(b)}`;
}

/** Composite `fg` over opaque `bg` (alpha blending). */
export function composite(fg: RGBA, bg: RGBA): RGBA {
   const a = fg.a;
   return { r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a), a: 1 };
}

export function relativeLuminance(color: string | RGBA): number {
   const c = typeof color === 'string' ? parseCssColor(color) : color;
   const lin = (ch: number) => {
      const s = ch / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
   };
   return 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
}

/** Contrast ratio of `fg` on `bg`. A translucent fg is composited over bg first; bg is assumed opaque-ish (composited over black if translucent). */
export function contrastRatio(fg: string, bg: string): number {
   const bgC = parseCssColor(bg);
   const bgOpaque = bgC.a < 1 ? composite(bgC, { r: 0, g: 0, b: 0, a: 1 }) : bgC;
   const fgC = parseCssColor(fg);
   const fgOpaque = fgC.a < 1 ? composite(fgC, bgOpaque) : fgC;
   const l1 = relativeLuminance(fgOpaque);
   const l2 = relativeLuminance(bgOpaque);
   const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
   return (hi + 0.05) / (lo + 0.05);
}
