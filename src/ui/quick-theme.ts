import { patchSettings, type DarkModeSetting } from '../core/storage';
import { useTheme } from '../features/focus/controller';
import { LAYOUT_CHOICES, swatches } from '../features/themes/layout';
import { BUILT_IN_THEMES } from '../features/themes/presets';
import type { Theme } from '../features/themes/types';
import type { UiCtx } from './context';
import { h } from './h';

const MODES: [DarkModeSetting, string][] = [['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']];

function swatchBg({ colors: c, cardGradients }: Theme): string {
  const grid = swatches({ cardGradients } as Theme);
  if (grid.length < 5) return `linear-gradient(135deg,${c.bg} 50%,${c.accent} 50%)`;
  return `conic-gradient(${grid.map((x, i) => `${x} ${i * 72}deg ${i * 72 + 72}deg`).join(',')})`;
}

function choice<V extends string | number>(label: string, value: V, options: readonly (readonly [V, string])[], pick: (v: V) => void) {
  return h('div', { class: 'qt-row', role: 'group', 'aria-label': label },
    h('span', { class: 'muted' }, label),
    h('span', null, options.map(([v, text]) =>
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-pressed': String(v === value), 'aria-label': `${label}: ${text}`, onclick: () => pick(v) }, text))));
}

/** The sidebar's quick theme and layout popover. Every control writes a setting; the theme
 * engine picks it up from storage and repaints the page. */
export function renderQuickTheme(ctx: UiCtx): Node[] {
  const s = ctx.engine.currentSettings;
  const { theme, mode } = ctx.engine.current;
  const custom = ctx.engine.customThemes;
  const nodes: Node[] = [
    choice('Mode', s.darkMode, MODES, (darkMode) => void patchSettings({ darkMode })),
    h('div', { class: 'swatches', role: 'group', 'aria-label': 'Theme' },
      [...custom, ...BUILT_IN_THEMES].filter((t) => t.mode === mode).map((t) =>
        h('button', { type: 'button', class: 'swatch', style: `background:${swatchBg(t)}`, title: t.name, 'aria-label': t.name,
          'aria-pressed': String(t.id === theme.id), onclick: () => void useTheme(t.id, custom, mode === 'dark') }))),
    h('div', { class: 'small muted' }, theme.name),
  ];
  if (ctx.adapter.platform !== 'canvas') return nodes;
  for (const c of LAYOUT_CHOICES)
    nodes.push(choice<string | number>(c.label, s[c.key], c.options, (v) => void patchSettings({ [c.key]: v })));
  nodes.push(h('label', { class: 'qt-row' }, 'Hide Canvas’s To Do list',
    h('input', { type: 'checkbox', class: 'check', 'aria-label': 'Hide Canvas’s To Do list', checked: s.hideNativeTodo,
      onchange: () => void patchSettings({ hideNativeTodo: !s.hideNativeTodo }) })));
  return nodes;
}
