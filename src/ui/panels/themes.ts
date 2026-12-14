import { patchSettings, type DarkModeSetting, type Settings } from '../../core/storage';
import { useTheme } from '../../features/focus/controller';
import { LAYOUT_CHOICES } from '../../features/themes/layout';
import { BUILT_IN_THEMES } from '../../features/themes/presets';
import type { Theme } from '../../features/themes/types';
import type { UiCtx } from '../context';
import { h, icon, motion, segmented, switchRow } from '../h';

/** A quick spring with a small overshoot: lively, but it settles fast. */
const SNAP = 'cubic-bezier(.3,1.35,.55,1)';
import { createThemePreview } from '../theme-preview';

const MODES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'Auto', 'sun-moon']] as const;
let built: ReturnType<typeof build> | null = null;

/** Themes first: brightness, every theme as a tile, and Canvas's dashboard layout. Built once per
 * theme list and patched in place, so switches and thumbs animate instead of being redrawn. */
export function renderThemes(ctx: UiCtx): HTMLElement {
  const { mode, theme } = ctx.engine.current;
  const custom = ctx.engine.customThemes;
  const s = ctx.engine.currentSettings;
  const list = [...custom, ...BUILT_IN_THEMES].filter((t) => t.mode === mode);
  const sig = `${mode}|${ctx.adapter.platform}`;
  const previous = built;
  built = previous?.sig === sig && previous.list.length === list.length && list.every((t, i) => t === previous.list[i])
    ? previous : build(ctx, list, sig);
  built.update(s, theme.id);
  return built.el;
}

function build(ctx: UiCtx, list: Theme[], sig: string) {
  const updates: ((s: Settings, id: string) => void)[] = [];
  const pick = (t: Theme, tile: HTMLElement) => {
    motion(tile, [{ transform: 'scale(.95)' }, { transform: 'scale(1)' }], { duration: 260, easing: SNAP });
    void useTheme(t.id, ctx.engine.customThemes, ctx.engine.current.mode === 'dark');
  };

  const mode = segmented<DarkModeSetting>('Brightness', MODES, (darkMode) => void patchSettings({ darkMode }), 'seg-mini seg-lg');
  updates.push((s) => mode.update(s.darkMode === 'schedule' ? 'system' : s.darkMode));

  const name = h('strong', { class: 'ellipsis' });
  const shuffle = h('button', { type: 'button', class: 'btn btn-ghost btn-sm', title: 'Surprise me', onclick: () => {
    const others = list.filter((t) => t.id !== ctx.engine.current.theme.id);
    const next = others[Math.floor(Math.random() * others.length)];
    motion(shuffle.firstElementChild!, [{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 420, easing: SNAP });
    if (next) void useTheme(next.id, ctx.engine.customThemes, ctx.engine.current.mode === 'dark');
  } }, icon('shuffle', 15), 'Shuffle');
  updates.push((_s, id) => { name.textContent = list.find((t) => t.id === id)?.name ?? ctx.engine.current.theme.name; });

  const grid = (title: string, themes: Theme[]) => themes.length ? h('section', { class: 'sec' },
    h('h3', { class: 'eyebrow' }, title),
    h('div', { class: 'tiles' }, themes.map((t) => {
      const tile = h('button', { type: 'button', class: 'tile', 'aria-pressed': 'false', 'aria-label': `Use ${t.name} theme`, title: t.name,
        onclick: () => pick(t, tile) },
        h('span', { class: 'tile-preview' }, createThemePreview(t)),
        h('span', { class: 'tile-caption' }, h('span', { class: 'ellipsis' }, t.name),
          h('span', { class: 'tile-check' }, icon('check', 12))));
      updates.push((_s, id) => tile.setAttribute('aria-pressed', String(t.id === id)));
      return tile;
    }))) : null;

  const nodes: (Node | null)[] = [
    mode.el,
    h('div', { class: 'now' }, h('span', { class: 'muted small' }, 'Wearing'), name, h('span', { class: 'grow' }), shuffle),
    grid('Scenes', list.filter((t) => t.art)),
    grid('Colors', list.filter((t) => !t.art)),
  ];

  if (ctx.adapter.platform === 'canvas') {
    const rows: HTMLElement[] = [];
    for (const c of LAYOUT_CHOICES) {
      const seg = segmented<string | number>(c.label, c.options, (v) => void patchSettings({ [c.key]: v }));
      updates.push((s) => seg.update(s[c.key]));
      rows.push(h('div', { class: 'lay-row' }, h('span', null, c.label), seg.el));
    }
    const toggles: [string, (s: Settings) => boolean, (v: boolean) => Partial<Settings>][] = [
      ['Canvas’s To Do list', (s) => !s.hideNativeTodo, (v) => ({ hideNativeTodo: !v })],
      ['Grades on cards', (s) => s.showGradeBadges, (v) => ({ showGradeBadges: v })],
      ['Hide old courses', (s) => s.hideUngradedCards, (v) => ({ hideUngradedCards: v })],
      ['Simpler cards', (s) => s.hideCardFooter, (v) => ({ hideCardFooter: v })],
    ];
    for (const [label, get, set] of toggles) {
      const sw = switchRow(label, false, (v) => void patchSettings(set(v)));
      updates.push((s) => sw.update(get(s)));
      rows.push(sw.el);
    }
    nodes.push(h('section', { class: 'sec' }, h('h3', { class: 'eyebrow' }, 'Dashboard'), h('div', { class: 'group' }, rows)));
  }
  nodes.push(h('button', { type: 'button', class: 'btn btn-outline', onclick: () => ctx.openPage('options', 'themes') }, icon('palette', 15), 'Make your own'));

  return {
    sig,
    list,
    el: h('div', { class: 'stack', style: 'gap:18px' }, nodes),
    update: (s: Settings, id: string) => updates.forEach((u) => u(s, id)),
  };
}

/** Forget the cached panel (the sidebar is going away). */
export function disposeThemesPanel(): void {
  built = null;
}
