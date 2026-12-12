// WCAG 2.x relative luminance and contrast ratio.

export function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  let h = m[1]!;
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function luminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  return 0.2126 * channel(rgb[0]) + 0.7152 * channel(rgb[1]) + 0.0722 * channel(rgb[2]);
}

export function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** Black or white, whichever reads better on `bg`. */
export function readableOn(bg: string): '#000000' | '#FFFFFF' {
  return contrast(bg, '#000000') >= contrast(bg, '#FFFFFF') ? '#000000' : '#FFFFFF';
}

/** Mix two hex colors; t=0 → a, t=1 → b. */
export function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a) ?? [0, 0, 0];
  const y = hexToRgb(b) ?? [0, 0, 0];
  const c = x.map((v, i) => Math.round(v + (y[i]! - v) * t));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

export interface ContrastIssue { pair: string; ratio: number; min: number }

/** Checks the pairs DESIGN.md requires. Used by the tests and the theme editor's warnings. */
export function auditColors(c: {
  bg: string; surface: string; surface2: string; text: string; muted: string;
  accent: string; accentText: string;
}): ContrastIssue[] {
  const checks: [string, string, string, number][] = [
    ['text / bg', c.text, c.bg, 4.5],
    ['text / surface', c.text, c.surface, 4.5],
    ['text / surface-2', c.text, c.surface2, 4.5],
    ['muted / bg', c.muted, c.bg, 4.5],
    ['muted / surface', c.muted, c.surface, 4.5],
    ['muted / surface-2', c.muted, c.surface2, 4.5],
    ['accent-text / accent', c.accentText, c.accent, 4.5],
    ['accent / surface', c.accent, c.surface, 3],
  ];
  return checks
    .map(([pair, fg, bg, min]) => ({ pair, ratio: contrast(fg, bg), min }))
    .filter((r) => r.ratio < r.min);
}
