// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { canvasAdapter } from '../src/adapters/canvas';
import { coursesJson, dashboardHtml, ORIGIN } from '../src/adapters/fixtures/canvas';
import { DEFAULT_SETTINGS, mergeSettings } from '../src/core/storage';
import type { Course, Platform } from '../src/core/types';
import { courseSlot } from '../src/features/themes/course-colors';
import { buildLmsCss, buildPolishCss, type PolishFlags } from '../src/features/themes/css';
import type { ThemeEngine } from '../src/features/themes/engine';
import { DEFAULT_DARK, DEFAULT_LIGHT } from '../src/features/themes/presets';
import { clearCardDecorations, decorateCards } from '../src/ui/card-badges';
import { SHADOW_CSS } from '../src/ui/shadow-css';

const PLATFORMS: Platform[] = ['canvas', 'brightspace', 'blackboard', 'moodle', 'classroom'];
const OFF: PolishFlags = { modernCards: false, hideNativeTodo: false, compactNav: false };

/** Splits a selector list on top-level commas (not the ones inside :is() / :not()). */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of list) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && !depth) {
      out.push(cur);
      cur = '';
    } else cur += ch;
  }
  return [...out, cur].map((s) => s.trim()).filter(Boolean);
}

/** Does any rule whose body matches `decl` select `el`? */
function selectedBy(css: string, decl: RegExp, el: Element): boolean {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [, list, body] of clean.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!decl.test(body!)) continue;
    for (const s of selectors(list!)) if (!s.includes('::') && !s.startsWith('@') && el.matches(s)) return true;
  }
  return false;
}

const FILLED = [
  '<a class="Button Button--primary" href="#">Submit</a>',
  '<a class="btn btn-primary" href="#">Submit</a>',
  '<a class="css-1x-view--inlineBlock-baseButton" href="#">Submit</a>',
  '<a class="badge badge-important" href="#">3</a>',
  '<a class="label label-success" href="#">Done</a>',
  '<a role="button" href="#">Menu</a>',
];

function mount(html: string): Element {
  document.body.innerHTML = `<div class="d2l-body"><c-wiz><div id="content">${html}</div></c-wiz></div>`;
  return document.querySelector('#content > *')!;
}

describe('LMS contrast traps', () => {
  it.each(PLATFORMS)('%s recolors plain links but never filled ones', (platform) => {
    for (const theme of [DEFAULT_LIGHT, DEFAULT_DARK]) {
      const css = buildLmsCss(theme, platform);
      const accentText = /(^|;)color:var\(--bk-accent\)/;
      expect(selectedBy(css, accentText, mount('<a href="/x">Syllabus</a>'))).toBe(true);
      for (const html of FILLED) expect(selectedBy(css, accentText, mount(html)), html).toBe(false);
    }
  });

  it('leaves primary and status buttons their own fill on Canvas', () => {
    const controlFill = /background:var\(--bk-surface-2\)/;
    for (const theme of [DEFAULT_LIGHT, DEFAULT_DARK]) {
      const css = buildLmsCss(theme, 'canvas');
      expect(selectedBy(css, controlFill, mount('<button class="Button">Cancel</button>'))).toBe(true);
      for (const cls of ['Button Button--primary', 'Button Button--danger', 'btn btn-primary', 'btn btn-success'])
        expect(selectedBy(css, controlFill, mount(`<button class="${cls}">Go</button>`)), cls).toBe(false);
    }
  });

  it('rescues pasted-in black text in dark mode only', () => {
    const el = '<div class="user_content"><span style="color: #000000;">Read this</span></div>';
    const fix = /^\s*color:var\(--bk-text\) !important/;
    const span = () => mount(el).querySelector('span')!;
    expect(selectedBy(buildLmsCss(DEFAULT_DARK, 'canvas'), fix, span())).toBe(true);
    expect(selectedBy(buildLmsCss(DEFAULT_LIGHT, 'canvas'), fix, span())).toBe(false);
    for (const style of ['color:rgb(0,0,0)', 'color: rgb(0, 0, 0)', 'font-size: 14px; color:black']) {
      const node = mount(`<div class="user_content"><span style="${style}">x</span></div>`).querySelector('span')!;
      expect(selectedBy(buildLmsCss(DEFAULT_DARK, 'canvas'), fix, node), style).toBe(true);
    }
    // A black *background* is not black text.
    const bg = mount('<div class="user_content"><span style="background-color: #000000;">x</span></div>').querySelector('span')!;
    expect(selectedBy(buildLmsCss(DEFAULT_DARK, 'canvas'), fix, bg)).toBe(false);
  });
});

describe('Canvas polish flags', () => {
  it('defaults to modern cards only, including for settings saved before these existed', () => {
    const old = mergeSettings({ themeLms: true });
    expect([old.modernCards, old.hideNativeTodo, old.compactNav]).toEqual([true, false, false]);
  });

  it('emits nothing when everything is off, or off Canvas', () => {
    expect(buildPolishCss('canvas', OFF, true)).toBe('');
    expect(buildPolishCss('moodle', DEFAULT_SETTINGS, true)).toBe('');
  });

  it('turns each option on independently', () => {
    expect(buildPolishCss('canvas', { ...OFF, modernCards: true }, true)).toMatch(/\.ic-DashboardCard\{border-radius:12px/);
    expect(buildPolishCss('canvas', { ...OFF, compactNav: true }, true)).toContain('.ic-app-header__menu-list-link');
    expect(buildPolishCss('canvas', { ...OFF, hideNativeTodo: true }, true)).not.toMatch(/border-radius|\.ic-DashboardCard\{/);
  });

  it('keeps the school colors when theming is off', () => {
    const css = buildPolishCss('canvas', DEFAULT_SETTINGS, false);
    expect(css).not.toContain('data-bk-slot');
    expect(css).not.toContain('var(--bk-card-bg)');
  });

  it('hides the native to-do without hiding grades or feedback in the same column', () => {
    const css = buildPolishCss('canvas', { ...OFF, hideNativeTodo: true }, true);
    document.body.innerHTML = `<aside id="right-side">
      <ul class="to-do-list"></ul><div class="events_list coming_up"></div>
      <div id="student-grades-right-content">Total: 88%</div><div class="events_list recent_feedback"></div></aside>`;
    const hidden = (s: string) => selectedBy(css, /display:none/, document.querySelector(s)!);
    expect(hidden('.to-do-list')).toBe(true);
    expect(hidden('.coming_up')).toBe(true);
    expect(hidden('#student-grades-right-content')).toBe(false);
    expect(hidden('.recent_feedback')).toBe(false);
    expect(hidden('#right-side')).toBe(false);
  });
});

describe('course spine on dashboard cards', () => {
  const course: Course = { key: `${ORIGIN}|101`, id: '101', origin: ORIGIN, platform: 'canvas', name: coursesJson[0]!.name!, url: `${ORIGIN}/courses/101` };
  const engine = { current: { theme: DEFAULT_LIGHT, mode: 'light' }, tokenCss: () => '' } as unknown as ThemeEngine;
  const card = () => document.querySelector<HTMLElement>('.ic-DashboardCard')!;

  it('marks cards with the course color slot and removes the mark on teardown', () => {
    document.body.innerHTML = dashboardHtml;
    decorateCards(canvasAdapter, [course], DEFAULT_SETTINGS, engine);
    expect(card().dataset.bkSlot).toBe(String(courseSlot(course.key)));
    clearCardDecorations();
    expect(card().hasAttribute('data-bk-slot')).toBe(false);
  });

  it('follows the user’s color pick and the modern cards switch', () => {
    document.body.innerHTML = dashboardHtml;
    decorateCards(canvasAdapter, [course], { ...DEFAULT_SETTINGS, courseStyle: { [course.key]: { color: '4' } } }, engine);
    expect(card().dataset.bkSlot).toBe('4');
    decorateCards(canvasAdapter, [course], { ...DEFAULT_SETTINGS, modernCards: false }, engine);
    expect(card().hasAttribute('data-bk-slot')).toBe(false);
    clearCardDecorations();
  });
});

describe('dark Canvas grades page', () => {
  const css = buildLmsCss(DEFAULT_DARK, 'canvas');
  const fill = /background(-color)?:var\(--bk-(page-bg|surface-2)\)/;
  const pick = (html: string, target: string) => {
    document.body.innerHTML = html;
    return selectedBy(css, fill, document.querySelector(target)!);
  };

  it('fills the breadcrumb bar, the active nav item and the white icon buttons', () => {
    expect(pick('<div class="ic-app-crumbs"></div>', '.ic-app-crumbs')).toBe(true);
    expect(pick('<nav id="breadcrumbs"><ul><li>Grades</li></ul></nav>', '#breadcrumbs li')).toBe(true);
    const nav = (cls: string) => `<li class="ic-app-header__menu-list-item ${cls}"><a class="ic-app-header__menu-list-link">Courses</a></li>`;
    expect(pick(nav('ic-app-header__menu-list-item--active'), 'a')).toBe(true);
    expect(pick(nav(''), 'a')).toBe(false);
    expect(pick('<table id="grades_summary"><tr><td><a class="toggle_comments_link"></a></td></tr></table>', '.toggle_comments_link')).toBe(true);
    for (const [html, target] of [['<a class="score_details_link"></a>', 'a'], ['<button class="ui-button">Go</button>', 'button'],
      ['<div class="ic-Action-header__Secondary"><button>Print</button></div>', 'button'], ['<select></select>', 'select']] as const)
      expect(pick(html, target), html).toBe(true);
  });
});

describe('no vertical color bars', () => {
  it('draws no thick side borders on LMS pages', () => {
    for (const platform of PLATFORMS)
      for (const theme of [DEFAULT_LIGHT, DEFAULT_DARK])
        expect(buildLmsCss(theme, platform, { polish: DEFAULT_SETTINGS })).not.toMatch(/border-(left|right|inline-start|inline-end)(-width)?:\s*[2-9]px/);
    expect(SHADOW_CSS).not.toMatch(/border-(left|right|inline-start|inline-end)(-width)?:\s*[2-9]px/);
  });
});
