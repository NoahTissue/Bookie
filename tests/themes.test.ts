import { describe, expect, it } from 'vitest';
import { ART_KINDS, artUrl, pageArtColors } from '../src/features/themes/art';
import { BUILT_IN_THEMES, DEFAULT_DARK, DEFAULT_LIGHT, findTheme } from '../src/features/themes/presets';
import { auditColors, contrast, luminance, mix } from '../src/features/themes/contrast';
import { exportTheme, importTheme, safeImageUrl, ThemeImportError } from '../src/features/themes/serialize';
import { COURSE_SLOTS, courseSlot } from '../src/features/themes/course-colors';
import { buildLmsCss, themeVars } from '../src/features/themes/css';
import { isDark, msUntilNextChange, resolveTheme, rotationIndex } from '../src/features/themes/resolve';
import { DEFAULT_SETTINGS, type Settings } from '../src/core/storage';
import type { Theme } from '../src/features/themes/types';

describe('built-in themes', () => {
  it('has at least 12 themes with unique ids', () => {
    expect(BUILT_IN_THEMES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(BUILT_IN_THEMES.map((t) => t.id)).size).toBe(BUILT_IN_THEMES.length);
  });

  it.each(BUILT_IN_THEMES.map((t) => [t.id, t] as const))('%s passes WCAG AA', (_id, theme) => {
    expect(auditColors(theme.colors)).toEqual([]);
  });

  it('ships the curated set and keeps ids that users may already have saved', () => {
    const names = BUILT_IN_THEMES.map((t) => t.name);
    for (const n of ['Paper', 'Charcoal', 'Mint Soda', 'Polar Night', 'Blackout', 'Vintage Paper', 'Ocean Breeze', 'Pastel Dreams',
      'Sage Garden', 'Catppuccin Mocha', 'Midnight Bloom', 'Amethyst Haze', 'Cosmic Night', 'Retro Terminal'])
      expect(names).toContain(n);
    const ids = BUILT_IN_THEMES.map((t) => t.id);
    for (const id of ['cozy-paper', 'matcha', 'ocean', 'pastel-bloom', 'graphite']) expect(ids).toContain(id);
    // Retired look-alikes still resolve, so a saved choice never falls back to the default.
    for (const id of ['calendar-light', 'notebook', 'midnight-slate', 'dusk', 'pantone-mocha-dark']) expect(findTheme(id)?.id).toBeTruthy();
  });

  it.each([
    ['art-bloom', 'pastel-bloom'], ['art-city', 'neon-tokyo'], ['art-reef', 'deep-ocean'], ['art-cosmos', 'cosmic-night'],
  ])('hides retired preset %s and resolves saved selections to %s', (retired, replacement) => {
    expect(BUILT_IN_THEMES.some((t) => t.id === retired)).toBe(false);
    expect(findTheme(retired)?.id).toBe(replacement);
  });

  it('ships the Pantone color grid, each with five card colors', () => {
    const pantone = BUILT_IN_THEMES.filter((t) => t.id.startsWith('pantone-'));
    expect(pantone).toHaveLength(6);
    for (const t of pantone) expect(t.cardGradients).toHaveLength(5);
    // The AA checks below only mean something if every color parsed.
    for (const t of BUILT_IN_THEMES)
      for (const c of [...Object.values(t.colors), ...(t.cardGradients ?? []).flat()]) expect(c, t.id).toMatch(/^#[0-9A-F]{6}$/);
  });

  it.each(BUILT_IN_THEMES.map((t) => [t.id, t] as const))('%s keeps controls and text distinct from every surface', (_id, { colors: c }) => {
    for (const bg of [c.bg, c.surface, c.surface2]) {
      expect(contrast(c.accent, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.text, bg)).toBeGreaterThanOrEqual(7);
      expect(contrast(c.muted, bg)).toBeGreaterThanOrEqual(5.5);
    }
  });

  it.each(BUILT_IN_THEMES.map((t) => [t.id, t] as const))('%s keeps links and overdue text readable', (_id, { colors: c }) => {
    for (const bg of [c.surface, c.bg]) expect(contrast(c.danger, bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.accent, c.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.success, c.surface)).toBeGreaterThanOrEqual(3);
  });

  it.each(BUILT_IN_THEMES.filter((t) => t.mode === 'dark').map((t) => [t.id, t] as const))('%s is layered and low-glare', (_id, { colors: c }) => {
    expect(c.bg).not.toBe('#000000');
    expect(c.text).not.toBe('#FFFFFF');
    expect(luminance(c.surface)).toBeGreaterThan(luminance(c.bg));
    expect(luminance(c.surface2)).toBeGreaterThan(luminance(c.surface));
  });

  it('dark course chips stay readable on every dark surface', () => {
    for (const { colors } of BUILT_IN_THEMES.filter((t) => t.mode === 'dark')) {
      for (const s of COURSE_SLOTS) {
        const [r, g, b, a] = s.dark.bg.match(/[\d.]+/g)!.map(Number) as [number, number, number, number];
        const tint = mix(colors.surface, '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join(''), a);
        expect(contrast(s.dark.ink, tint)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('covers Canvas page chrome, calendar, files, templates, and neutral InstUI buttons', () => {
    const css = buildLmsCss(DEFAULT_DARK, 'canvas');
    for (const selector of [
      '.header-bar', '#calendar-list-holder', '.fc-today', 'table.summary', '#syllabus', '#files-table',
      '.kl_flex_column', '.bs-btn-outline-light', '.dp-course-link', '.unpinned-discussions-v2__wrapper',
      '.ui-tabs-active', '.menu-item__badge', '[class*="baseButton__content"]',
      '[data-testid="files-search-button"]', '[data-testid="mark-all-announcement-read"]', '#discussion_settings',
    ]) expect(css).toContain(selector);
    expect(css).toMatch(/\.fc-today\{background-color:var\(--bk-accent-soft\)/);
    expect(css).toContain('[style*="background-color: rgb(19" i]');
    expect(css).toContain('[style*="background-color:#a" i]');
    expect(buildLmsCss(DEFAULT_LIGHT, 'canvas')).not.toContain('[data-testid="files-search-button"]');
  });

  it('defaults match DESIGN.md', () => {
    expect(DEFAULT_LIGHT.colors.accent).toBe('#2563EB');
    expect(DEFAULT_DARK.colors.bg).toBe('#151412');
  });

  it('light course tag ink passes AA on its tint', () => {
    for (const s of COURSE_SLOTS) expect(contrast(s.light.ink, s.light.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('assigns stable course slots', () => {
    expect(courseSlot('https://x.instructure.com|101')).toBe(courseSlot('https://x.instructure.com|101'));
    expect(courseSlot('anything', '3')).toBe(3);
  });
});

describe('artwork themes', () => {
  const arty = BUILT_IN_THEMES.filter((t) => t.art);

  it.each(arty.map((t) => [t.id, t] as const))('%s keeps page text readable over the artwork', (_id, theme) => {
    for (const bg of pageArtColors(theme.art!, theme.colors.bg)) {
      expect(contrast(theme.colors.text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(theme.colors.muted, bg)).toBeGreaterThanOrEqual(3);
    }
  });

  it('draws every scene and survives a share code', () => {
    // Older share codes can still use scenes that no longer have a built-in preset.
    const scenes = ART_KINDS.map((kind) => ({ ...DEFAULT_DARK, art: { kind, colors: ['#151222', '#A45168', '#47335F', '#141224'] } }));
    for (const theme of [...scenes, ...arty]) {
      expect(decodeURIComponent(artUrl(theme.art!, 300, 200))).not.toMatch(/NaN|undefined/);
      expect(artUrl(theme.art!, 300, 200)).toMatch(/^url\("data:image\/svg\+xml,[^"]+"\)$/);
      expect(importTheme(exportTheme(theme)).art).toEqual(theme.art);
    }
  });
});

describe('theme serialization', () => {
  const custom: Theme = {
    ...BUILT_IN_THEMES[3]!,
    id: 'mine',
    name: 'Late night <b>study</b>',
    builtIn: false,
    font: 'custom:Atkinson Hyperlegible',
    radius: 12,
    background: { src: 'https://images.example.com/desk.jpg', brightness: 80, blur: 6, dim: 40 },
    cardGradients: [['#112233', '#445566']],
  };

  it('round-trips through the compact BK1 code', () => {
    const code = exportTheme(custom);
    expect(code.startsWith('BK1.')).toBe(true);
    expect(code).not.toMatch(/[+/=]/); // url-safe
    const back = importTheme(code, () => 'new-id');
    expect(back.id).toBe('new-id');
    expect(back.colors).toEqual(custom.colors);
    expect(back.mode).toBe(custom.mode);
    expect(back.radius).toBe(12);
    expect(back.font).toBe('custom:Atkinson Hyperlegible');
    expect(back.background).toEqual(custom.background);
    expect(back.cardGradients).toEqual([['#112233', '#445566']]);
    expect(back.name).toBe('Late night bstudy/b'); // markup stripped
    expect(back.builtIn).toBeUndefined();
  });

  it('is compact', () => {
    expect(exportTheme(BUILT_IN_THEMES[0]!).length).toBeLessThan(220);
  });

  it('accepts long-form JSON', () => {
    const t = importTheme(JSON.stringify({ name: 'J', mode: 'dark', colors: DEFAULT_DARK.colors }), () => 'j');
    expect(t.mode).toBe('dark');
    expect(t.colors.accent).toBe(DEFAULT_DARK.colors.accent);
  });

  it('drops local image keys and unsafe URLs', () => {
    const local = { ...custom, background: { src: 'img:mine', brightness: 100, blur: 0, dim: 0 } };
    expect(importTheme(exportTheme(local)).background).toBeUndefined();
    expect(safeImageUrl('javascript:alert(1)')).toBeNull();
    expect(safeImageUrl('http://insecure.example/a.png')).toBeNull();
    expect(safeImageUrl('https://x.example/a.png")}body{display:none')).toBeNull();
    expect(safeImageUrl('https://x.example/a.png')).toBe('https://x.example/a.png');
  });

  it('rejects garbage and bad colors with a clear message', () => {
    expect(() => importTheme('hello')).toThrow(ThemeImportError);
    expect(() => importTheme(JSON.stringify({ colors: { ...DEFAULT_DARK.colors, bg: 'red;}' } }))).toThrow(/bg color/);
  });

  it('clamps slider values', () => {
    const t = importTheme(JSON.stringify({
      colors: DEFAULT_DARK.colors,
      radius: 999,
      background: { src: 'https://a.example/x.jpg', brightness: 900, blur: -5, dim: 300 },
    }));
    expect(t.radius).toBe(20);
    expect(t.background).toEqual({ src: 'https://a.example/x.jpg', brightness: 200, blur: 0, dim: 90 });
  });
});

describe('theme resolution', () => {
  const s = (patch: Partial<Settings>): Settings => ({ ...DEFAULT_SETTINGS, ...patch });

  it('follows manual, system and scheduled dark mode', () => {
    const noon = new Date(2026, 0, 5, 12, 0);
    const night = new Date(2026, 0, 5, 23, 0);
    const early = new Date(2026, 0, 5, 6, 30);
    expect(isDark(s({ darkMode: 'dark' }), noon, false)).toBe(true);
    expect(isDark(s({ darkMode: 'system' }), noon, true)).toBe(true);
    const sched = s({ darkMode: 'schedule', darkFrom: '20:00', darkTo: '07:00' });
    expect(isDark(sched, noon, true)).toBe(false);
    expect(isDark(sched, night, false)).toBe(true);
    expect(isDark(sched, early, false)).toBe(true);
  });

  it('picks the slot theme and falls back when missing', () => {
    const r = resolveTheme(s({ darkMode: 'dark', darkThemeId: 'retro-terminal' }), [], new Date(), false);
    expect(r.theme.id).toBe('retro-terminal');
    const f = resolveTheme(s({ darkMode: 'dark', darkThemeId: 'deleted' }), [], new Date(), false);
    expect(f.theme.id).toBe('notion-night');
  });

  it('rotates through the pool for the current mode', () => {
    const settings = s({
      darkMode: 'light',
      rotate: { enabled: true, every: 'day', themeIds: ['mint-soda', 'matcha', 'ocean', 'graphite'] },
    });
    const seen = new Set<string>();
    for (let d = 0; d < 3; d++) seen.add(resolveTheme(settings, [], new Date(2026, 2, 1 + d, 12), false).theme.id);
    expect(seen).toEqual(new Set(['mint-soda', 'matcha', 'ocean'])); // graphite is dark: skipped
    expect(rotationIndex('week', new Date(2026, 2, 2, 1), 5)).toBe(rotationIndex('week', new Date(2026, 2, 8, 23), 5));
  });

  it('schedules exactly one wake-up at the next boundary', () => {
    const ms = msUntilNextChange(s({ darkMode: 'schedule', darkFrom: '20:00', darkTo: '07:00' }), new Date(2026, 0, 1, 19, 30, 0));
    expect(ms).toBe(30 * 60_000);
    expect(msUntilNextChange(s({ darkMode: 'system' }), new Date())).toBeNull();
  });
});

describe('LMS css', () => {
  it('maps onto platform variables and never inverts', () => {
    const css = buildLmsCss(DEFAULT_DARK, 'canvas');
    expect(css).toContain('--ic-brand-primary:var(--bk-accent)');
    expect(css).toContain('color-scheme:dark');
    expect(css).not.toMatch(/invert\(/);
    expect(buildLmsCss(DEFAULT_LIGHT, 'brightspace')).toContain('--d2l-color-celestine');
    expect(buildLmsCss(DEFAULT_LIGHT, 'moodle')).toContain('--bs-body-bg');
  });

  it('adds the background layers with sliders applied', () => {
    const t: Theme = { ...DEFAULT_LIGHT, background: { src: 'https://a.example/x.jpg', brightness: 70, blur: 4, dim: 35 } };
    const css = buildLmsCss(t, 'moodle', { backgroundUrl: 'https://a.example/x.jpg' });
    expect(css).toContain('brightness(70%) blur(4px)');
    expect(css).toContain('var(--bk-bg) 35%');
    expect(themeVars(t)['--bk-radius']).toBe('8px');
  });
});
