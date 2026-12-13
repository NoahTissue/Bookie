import { ART_KINDS } from './art';
import type { Theme, ThemeBackground, ThemeColors } from './types';
import { clamp, uid } from '../../core/util';
import { FONT_STACKS, sanitizeFamily } from './fonts';

/**
 * Share format: `BK1.` + base64url(JSON) with short keys, e.g.
 * `BK1.eyJuIjoiT2NlYW4iLCJtIjoibCIsImMiOlsiRUVGNTVGOCIs…`
 * Plain JSON (the long form) is accepted on import as well.
 */
const COLOR_ORDER: (keyof ThemeColors)[] = [
  'bg', 'surface', 'surface2', 'border', 'text', 'muted', 'accent', 'accentText', 'highlight', 'danger', 'success',
];
const PREFIX = 'BK1.';

interface Compact {
  n: string;
  m: 'l' | 'd';
  c: string[];
  f?: string;
  r?: number;
  b?: [string, number, number, number];
  g?: string[];
  a?: [string, ...string[]];
}

const HEX = /^#?[0-9a-f]{6}$/i;
const hex = (v: unknown): string | null =>
  typeof v === 'string' && HEX.test(v.trim()) ? '#' + v.trim().replace('#', '').toUpperCase() : null;

function b64urlEncode(s: string): string {
  const bytes = new TextEncoder().encode(s);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}

export function exportTheme(theme: Theme): string {
  const c: Compact = {
    n: theme.name,
    m: theme.mode === 'dark' ? 'd' : 'l',
    c: COLOR_ORDER.map((k) => theme.colors[k].replace('#', '')),
  };
  if (theme.font !== 'system') c.f = theme.font;
  if (theme.radius !== 8) c.r = theme.radius;
  // Uploaded images are local-only; only shareable https URLs travel with the theme.
  const bg = theme.background;
  if (bg && /^https:\/\//i.test(bg.src)) c.b = [bg.src, bg.brightness, bg.blur, bg.dim];
  if (theme.cardGradients?.length) c.g = theme.cardGradients.map(([a, b]) => a.replace('#', '') + b.replace('#', ''));
  if (theme.art) c.a = [theme.art.kind, ...theme.art.colors.map((x) => x.replace('#', ''))];
  return PREFIX + b64urlEncode(JSON.stringify(c));
}

export class ThemeImportError extends Error {}

/** Parses either share format. Always returns a fresh, sanitized, non-built-in theme. */
export function importTheme(input: string, idFactory: () => string = () => uid('t_')): Theme {
  const raw = input.trim();
  let data: unknown;
  try {
    data = raw.startsWith(PREFIX) ? JSON.parse(b64urlDecode(raw.slice(PREFIX.length))) : JSON.parse(raw);
  } catch {
    throw new ThemeImportError('That isn’t a Bookie theme. Paste a code that starts with BK1. or a theme JSON.');
  }
  if (!data || typeof data !== 'object') throw new ThemeImportError('The theme code is empty.');
  const d = data as Record<string, unknown>;
  return 'c' in d && Array.isArray(d.c) ? fromCompact(d as unknown as Compact, idFactory) : fromLong(d, idFactory);
}

function fromCompact(c: Compact, idFactory: () => string): Theme {
  if (c.c.length !== COLOR_ORDER.length) throw new ThemeImportError('The theme code is missing colors.');
  const colors = {} as ThemeColors;
  COLOR_ORDER.forEach((k, i) => {
    const v = hex(c.c[i]);
    if (!v) throw new ThemeImportError(`The theme’s ${k} color isn’t a valid hex color.`);
    colors[k] = v;
  });
  const theme: Theme = {
    id: idFactory(),
    name: cleanName(c.n),
    mode: c.m === 'd' ? 'dark' : 'light',
    colors,
    font: cleanFont(c.f),
    radius: clamp(Number(c.r ?? 8) || 0, 0, 20),
  };
  if (Array.isArray(c.b)) {
    const bg = cleanBackground({ src: c.b[0], brightness: c.b[1], blur: c.b[2], dim: c.b[3] });
    if (bg && bg.src.startsWith('https:')) theme.background = bg;
  }
  if (Array.isArray(c.g)) theme.cardGradients = cleanGradients(c.g.map((s) => [String(s).slice(0, 6), String(s).slice(6, 12)]));
  if (Array.isArray(c.a)) theme.art = cleanArt(c.a[0], c.a.slice(1));
  return theme;
}

function fromLong(d: Record<string, unknown>, idFactory: () => string): Theme {
  const src = (d.colors ?? {}) as Record<string, unknown>;
  const colors = {} as ThemeColors;
  for (const k of COLOR_ORDER) {
    const v = hex(src[k]);
    if (!v) throw new ThemeImportError(`The theme’s ${k} color isn’t a valid hex color.`);
    colors[k] = v;
  }
  const theme: Theme = {
    id: idFactory(),
    name: cleanName(d.name),
    mode: d.mode === 'dark' ? 'dark' : 'light',
    colors,
    font: cleanFont(d.font),
    radius: clamp(Number(d.radius ?? 8) || 0, 0, 20),
  };
  const bg = d.background ? cleanBackground(d.background as Record<string, unknown>) : null;
  // A shared theme can't point at someone else's local image key.
  if (bg && bg.src.startsWith('https:')) theme.background = bg;
  if (Array.isArray(d.cardGradients)) theme.cardGradients = cleanGradients(d.cardGradients as unknown[]);
  const art = d.art as { kind?: unknown; colors?: unknown } | undefined;
  if (Array.isArray(art?.colors)) theme.art = cleanArt(art.kind, art.colors);
  return theme;
}

function cleanArt(value: unknown, list: unknown[]): Theme['art'] {
  const colors = list.slice(0, 4).map(hex).filter((c) => c !== null);
  const kind = ART_KINDS.find((k) => k === value);
  return kind && colors.length === 4 ? { kind, colors } : undefined;
}

function cleanName(v: unknown): string {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) : '';
  return s || 'Imported theme';
}

function cleanFont(v: unknown): string {
  if (typeof v !== 'string') return 'system';
  if (v in FONT_STACKS) return v;
  const fam = sanitizeFamily(v.replace(/^custom:/, ''));
  return fam ? `custom:${fam}` : 'system';
}

export function cleanBackground(b: Record<string, unknown>): ThemeBackground | null {
  const src = safeImageUrl(b.src);
  if (!src) return null;
  return {
    src,
    brightness: clamp(Number(b.brightness ?? 100) || 0, 0, 200),
    blur: clamp(Number(b.blur ?? 0) || 0, 0, 24),
    dim: clamp(Number(b.dim ?? 0) || 0, 0, 90),
  };
}

function cleanGradients(list: unknown[]): [string, string][] {
  const out: [string, string][] = [];
  for (const g of list.slice(0, 12)) {
    if (!Array.isArray(g)) continue;
    const a = hex(g[0]);
    const b = hex(g[1]);
    if (a && b) out.push([a, b]);
  }
  return out;
}

/** https URLs (no quotes/parens/backslashes, so they can sit inside CSS url("…")) or local image keys. */
export function safeImageUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (/^img:[\w-]{1,64}$/.test(s)) return s;
  if (!/^https:\/\/[^\s"'()\\<>]+$/i.test(s) || s.length > 2048) return null;
  try {
    return new URL(s).protocol === 'https:' ? s : null;
  } catch {
    return null;
  }
}
