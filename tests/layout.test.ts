// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { canvasAdapter } from '../src/adapters/canvas';
import { dashboardHtml, ORIGIN } from '../src/adapters/fixtures/canvas';
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '../src/core/storage';
import type { Course } from '../src/core/types';
import { buildLmsCss, buildPolishCss, type PolishFlags } from '../src/features/themes/css';
import type { ThemeEngine } from '../src/features/themes/engine';
import { HUES } from '../src/features/themes/hues';
import { BUILT_IN_THEMES, DEFAULT_DARK, DEFAULT_LIGHT } from '../src/features/themes/presets';
import { clearCardDecorations, decorateCards } from '../src/ui/card-badges';

const OFF: PolishFlags = { modernCards: false, hideNativeTodo: false, compactNav: false };
const css = (flags: Partial<PolishFlags>, themed = true) => buildPolishCss('canvas', { ...OFF, ...flags }, themed);

describe('layout settings', () => {
  it('default to leaving Canvas as it is, also for settings saved earlier', () => {
    const s = mergeSettings({ themeLms: true });
    expect([s.gridColumns, s.cardDensity, s.cardColorMode, s.hideCardFooter, s.hideUngradedCards]).toEqual(['auto', 'comfortable', 'accent', false, false]);
    expect(css({ gridColumns: 'auto', cardDensity: 'comfortable', cardColorMode: 'accent' })).toBe('');
  });

  it('lays cards out in the chosen number of columns', () => {
    for (const n of [2, 3, 4] as const) expect(css({ gridColumns: n })).toContain(`grid-template-columns:repeat(${n},minmax(0,1fr))`);
    expect(css({ gridColumns: 'auto' })).not.toContain('grid-template-columns');
  });

  it('changes banner height and spacing with density', () => {
    expect(css({ cardDensity: 'compact' })).toContain('height:72px');
    expect(css({ cardDensity: 'spacious' })).toContain('height:184px');
    expect(css({ cardDensity: 'compact', gridColumns: 3 })).toContain('gap:12px');
  });

  it('lets density override the modern card padding', () => {
    const out = css({ modernCards: true, cardDensity: 'compact' });
    expect(out.indexOf('padding:8px 12px')).toBeGreaterThan(out.indexOf('padding:12px 16px'));
  });

  it('hides footers and ungraded shells only when asked', () => {
    expect(css({ hideCardFooter: true })).toContain('.ic-DashboardCard__action-container');
    expect(css({ hideUngradedCards: true })).toContain('.ic-DashboardCard[data-bk-shell]{display:none!important}');
    expect(css({ gridColumns: 2 })).not.toContain('action-container');
  });

  it('applies card color modes only when Bookie is theming', () => {
    expect(css({ cardColorMode: 'tinted' })).toContain('color-mix');
    expect(css({ cardColorMode: 'tinted' })).toContain('--bk-course:');
    expect(css({ cardColorMode: 'minimal' })).toContain('background:var(--bk-surface-2)');
    expect(css({ cardColorMode: 'tinted' }, false)).toBe('');
  });

  it('works on top of a full theme', () => {
    const full = buildLmsCss(DEFAULT_DARK, 'canvas', { polish: { ...DEFAULT_SETTINGS, gridColumns: 4 } });
    expect(full).toContain('repeat(4,');
    expect(full).toContain('#global_nav_courses_link');
    expect(full).toContain('.button-sidebar-wide');
    expect(buildLmsCss(DEFAULT_LIGHT, 'canvas')).not.toContain('.button-sidebar-wide');
  });
});

describe('dashboard cards', () => {
  const course = (id: string, scorePercent: number | null): Course => ({ key: `${ORIGIN}|${id}`, id, origin: ORIGIN, platform: 'canvas', name: id, url: `${ORIGIN}/courses/${id}`, scorePercent });
  const engine = { current: { theme: BUILT_IN_THEMES.find((t) => t.id === 'pantone-peri')!, mode: 'light' }, tokenCss: () => '' } as unknown as ThemeEngine;
  const run = (courses: Course[], patch: Partial<Settings>) => {
    decorateCards(canvasAdapter, courses, { ...DEFAULT_SETTINGS, ...patch }, engine);
    return [...document.querySelectorAll('.ic-DashboardCard')];
  };

  it('tags ungraded cards, but not before any class has a grade', () => {
    document.body.innerHTML = dashboardHtml;
    const on = { hideUngradedCards: true };
    expect(run([course('101', null), course('102', null)], on).map((c) => c.hasAttribute('data-bk-shell'))).toEqual([false, false]);
    expect(run([course('101', 91), course('102', null)], on).map((c) => c.hasAttribute('data-bk-shell'))).toEqual([false, true]);
    expect(run([course('101', 91), course('102', null)], {}).map((c) => c.hasAttribute('data-bk-shell'))).toEqual([false, false]);
    clearCardDecorations();
  });

  it('tags Ongoing term cards and clears the tag on teardown', () => {
    document.body.innerHTML = dashboardHtml;
    document.querySelector('.ic-DashboardCard__header-title')!.insertAdjacentHTML('afterend', '<div class="ic-DashboardCard__header-term">Ongoing Term</div>');
    const [first] = run([course('101', null), course('102', null)], { hideUngradedCards: true });
    expect(first!.hasAttribute('data-bk-shell')).toBe(true);
    clearCardDecorations();
    expect(first!.hasAttribute('data-bk-shell')).toBe(false);
  });

  it('paints gradients in the rich mode and hands the fill to CSS otherwise', () => {
    document.body.innerHTML = dashboardHtml;
    const hero = () => document.querySelectorAll<HTMLElement>('.ic-DashboardCard__header_hero')[1]!;
    run([course('102', 80)], {});
    expect(hero().style.getPropertyValue('background-image')).toContain('linear-gradient');
    run([course('102', 80)], { cardColorMode: 'tinted', modernCards: false });
    expect(hero().getAttribute('style') ?? '').not.toContain('linear-gradient');
    expect(document.querySelectorAll('.ic-DashboardCard')[1]!.hasAttribute('data-bk-slot')).toBe(true);
    clearCardDecorations();
  });
});

describe('feature colors', () => {
  it('match between the injected UI and the extension pages', () => {
    const page = readFileSync('src/pages/styles.css', 'utf8');
    for (const [f, hue] of Object.entries(HUES)) expect(page).toMatch(new RegExp(`\\[data-f="${f}"\\][^{]*\\{ --f: ${hue}; \\}`));
  });
});
