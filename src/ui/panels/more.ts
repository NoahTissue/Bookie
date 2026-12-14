import { focusItem, LAUNCHER_STYLES, LAUNCHER_VISIBILITY, patchSettings, type FocusState, type Settings } from '../../core/storage';
import { openBreathing } from '../../features/focus/breathing';
import { formatClock, remainingMs } from '../../features/focus/pomodoro';
import type { UiCtx } from '../context';
import { h, icon, type IconName } from '../h';

let focus: FocusState | null = null;
let unwatch: (() => void) | null = null;

/** Everything that isn't themes, to-dos or grades: one tap away, out of the way. */
export function renderMore(ctx: UiCtx, open: (sub: 'focus' | 'notes') => void, palette: () => void): HTMLElement {
  unwatch ??= focusItem.watch((v) => { focus = v; ctx.rerender(); });
  if (!focus) void focusItem.getValue().then((v) => { focus = v; ctx.rerender(); });
  const s = ctx.engine.currentSettings;
  const running = focus?.running;
  const tile = (f: string, ic: IconName, title: string, sub: string, run: () => void, ext = false) =>
    h('button', { type: 'button', class: 'more-tile', 'data-f': f, onclick: run },
      h('span', { class: 'more-ic' }, icon(ic, 20)),
      h('span', { class: 'more-t' }, title, ext ? icon('arrow-up-right', 13) : null),
      h('span', { class: 'more-s bk-num' }, sub));
  return h('div', { class: 'stack', style: 'gap:18px' },
    h('div', { class: 'more-grid' },
      tile('focus', 'timer', 'Focus timer', running && focus ? `${formatClock(remainingMs(focus, s.focus, ctx.now()))} left` : `${s.focus.work} min sessions`, () => open('focus')),
      tile('notes', 'notebook-pen', 'Notes', 'Notes and flashcards', () => open('notes')),
      tile('today', 'layout-dashboard', 'Planner', 'Plan your week', () => ctx.openPage('planner', 'week'), true),
      tile('grades', 'calculator', 'GPA', 'Credits and finals', () => ctx.openPage('planner', 'grades'), true),
      tile('streak', 'wind', 'Breathe', `${s.breathing.seconds}s reset`, () => void openBreathing(ctx.root, s.breathing)),
      tile('themes', 'search', 'Search', 'Ctrl K anywhere', palette)),
    h('button', { type: 'button', class: 'btn btn-outline', onclick: () => ctx.openPage('options') }, icon('settings', 15), 'All settings'),
    launcherSettings(s));
}

function launcherSettings(s: Settings): HTMLElement {
  const select = (label: string, choices: Record<string, string>, current: string, change: (value: string) => void) =>
    h('label', { class: 'lay-row' }, h('span', null, label),
      h('select', { class: 'select', 'aria-label': label, onchange: (e: Event) => change((e.currentTarget as HTMLSelectElement).value) },
        Object.entries(choices).map(([value, text]) => h('option', { value, selected: value === current }, text))));

  return h('section', { class: 'sec' },
    h('h3', { class: 'eyebrow' }, 'Bookie button'),
    h('div', { class: 'group' },
      select('Visibility', LAUNCHER_VISIBILITY, s.launcherVisibility, (launcherVisibility) =>
        void patchSettings({ launcherVisibility: launcherVisibility as Settings['launcherVisibility'] })),
      select('Style', LAUNCHER_STYLES, s.launcherStyle, (launcherStyle) =>
        void patchSettings({ launcherStyle: launcherStyle as Settings['launcherStyle'] }))),
    s.launcherVisibility === 'hidden'
      ? h('p', { class: 'sw-hint', style: 'margin:8px 4px 0' }, 'Press Ctrl+K or ⌘K and choose Open Bookie sidebar.') : null);
}

export function disposeMorePanel(): void {
  unwatch?.();
  unwatch = null;
  focus = null;
}
