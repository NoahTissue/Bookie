import type { LmsAdapter } from '../adapters/types';
import { send } from '../core/messages';
import type { Course, Task } from '../core/types';
import { openBreathing } from '../features/focus/breathing';
import { resetTimer, toggleDarkMode, toggleTimer, useTheme } from '../features/focus/controller';
import type { Command } from '../features/palette/palette';
import { Palette } from '../features/palette/palette';
import { notesApi } from '../features/notes/remote';
import { courseSlot, slotStyle } from '../features/themes/course-colors';
import type { ThemeEngine } from '../features/themes/engine';
import { BUILT_IN_THEMES } from '../features/themes/presets';
import { filterTasks, visibleTasks } from '../features/todo/aggregate';
import type { TabId, UiCtx } from './context';
import { h, icon, iconButton, mount } from './h';
import { disposeFocusPanel, renderFocus } from './panels/focus';
import { renderGrades } from './panels/grades';
import { renderNotes } from './panels/notes';
import { renderToday } from './panels/today';
import { renderQuickTheme } from './quick-theme';
import { SHADOW_CSS } from './shadow-css';

const TABS: { id: TabId; label: string; icon: 'list-todo' | 'graduation-cap' | 'timer' | 'notebook-pen' }[] = [
  { id: 'today', label: 'To-do', icon: 'list-todo' },
  { id: 'grades', label: 'Grades', icon: 'graduation-cap' },
  { id: 'focus', label: 'Focus', icon: 'timer' },
  { id: 'notes', label: 'Notes', icon: 'notebook-pen' },
];

const RENDER: Record<TabId, (ctx: UiCtx) => HTMLElement> = {
  today: renderToday,
  grades: renderGrades,
  focus: renderFocus,
  notes: renderNotes,
};

function brandLogo(): HTMLImageElement {
  const logo = h('img', { class: 'brand-logo', alt: '', width: 24, height: 24 });
  // Some LMS pages block extension images with their content security policy.
  logo.addEventListener('error', () => logo.replaceWith(icon('notebook-pen', 24)), { once: true });
  logo.src = browser.runtime.getURL('/icon/48.png');
  return logo;
}

export interface Shell {
  host: HTMLElement;
  setData(d: { courses?: Course[]; tasks?: Task[]; completionLog?: Record<string, number> }): void;
  togglePalette(): void;
  destroy(): void;
}

export function createShell(opts: { adapter: LmsAdapter; origin: string; engine: ThemeEngine; courseIdFromUrl: () => string | null }): Shell {
  const host = document.createElement('bookie-ui');
  host.style.cssText = 'all:initial;position:fixed;top:0;left:0;width:0;height:0;z-index:2147483000;--bk-zoom:1.2;zoom:var(--bk-zoom)';
  const font = new FontFace('Bookie Parkinsans', `url(${browser.runtime.getURL('/parkinsans-bookie.woff2')})`, { weight: '700' });
  document.fonts.add(font);
  // Closed: page scripts can't read notes or tasks rendered inside.
  const root = host.attachShadow({ mode: 'closed' });
  const base = h('style', null, SHADOW_CSS);
  const tokens = h('style');
  const unregister = opts.engine.registerRoot(tokens);
  const controller = new AbortController();

  let open = false;
  let active: TabId = 'today';
  // Platforms that don't expose grades (Classroom, DOM-only adapters) get no Grades tab.
  const tabs = TABS.filter((t) => t.id !== 'grades' || opts.adapter.capabilities.grades);
  const containers = Object.fromEntries(TABS.map((t) => [t.id, h('div', { role: 'tabpanel', id: `bk-panel-${t.id}`, hidden: true })])) as Record<TabId, HTMLDivElement>;

  const ctx: UiCtx = {
    root,
    adapter: opts.adapter,
    signal: controller.signal,
    origin: opts.origin,
    engine: opts.engine,
    courses: [],
    tasks: [],
    completionLog: {},
    currentCourse: () => {
      const id = opts.courseIdFromUrl();
      return id ? ctx.courses.find((c) => c.id === id) : undefined;
    },
    rerender: () => schedule(),
    openTab: (t) => {
      active = t;
      setOpen(true);
    },
    toast,
    openPage: (page, hash) => void send({ type: 'open:page', page, hash }).catch(() => toast('Reload the page to reconnect Bookie.')),
    now: () => Date.now(),
  };

  const tabBar = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Bookie sections' });
  const quick = h('div', { class: 'quick-theme', role: 'dialog', 'aria-label': 'Theme and layout', hidden: true });
  const quickButton = iconButton('palette', 'Theme and layout', () => setQuick(!!quick.hidden));
  quickButton.setAttribute('aria-expanded', 'false');
  /** A header action whose icon carries its feature's color. */
  const hued = (f: string, b: HTMLButtonElement) => {
    b.dataset.f = f;
    return b;
  };
  const drawer = h(
    'aside',
    { class: 'drawer', 'aria-label': 'Bookie', 'data-open': 'false',
      onkeydown: (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        if (quick.hidden) return setOpen(false);
        setQuick(false);
        quickButton.focus();
      },
      // A press anywhere else in the drawer dismisses the popover.
      onpointerdown: (e: PointerEvent) => { const t = e.target as Node; if (!quick.hidden && !quick.contains(t) && !quickButton.contains(t)) setQuick(false); } },
    h('header', { class: 'drawer-head' },
      h('img', { class: 'brand', alt: 'Bookie', height: 28, src: browser.runtime.getURL('/wordmark.png') }),
      h('span', { class: 'grow' }),
      iconButton('search', 'Command palette (Ctrl+K)', () => palette.toggle()),
      hued('themes', quickButton),
      hued('streak', iconButton('moon', 'Toggle dark mode', () => void toggleDarkMode(opts.engine.current.mode === 'dark'))),
      hued('today', iconButton('layout-dashboard', 'Open planner', () => ctx.openPage('planner'))),
      iconButton('x', 'Close Bookie', () => setOpen(false))),
    h('div', { class: 'drawer-tabs' }, tabBar),
    h('div', { class: 'drawer-body' }, Object.values(containers)),
    h('footer', { class: 'drawer-foot' },
      h('span', null, h('span', { class: 'kbd' }, navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'), ' ', h('span', { class: 'kbd' }, 'K'), ' commands'),
      h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); ctx.openPage('options'); } }, 'Settings')),
    quick,
  );
  const count = h('span', { class: 'launcher-count bk-num', 'aria-hidden': 'true', hidden: true });
  const launcher = h('button', { class: 'launcher', type: 'button', 'aria-label': 'Open Bookie', onclick: () => setOpen(!open) }, brandLogo(), 'Bookie', count);
  /** What's still open today, on the closed launcher. */
  function updateCount() {
    const tasks = visibleTasks(ctx.tasks, opts.engine.currentSettings.showEvents);
    const left = filterTasks(tasks, 'today', Date.now()).filter((t) => !t.done).length;
    count.hidden = !left;
    count.textContent = left > 99 ? '99+' : String(left);
    launcher.setAttribute('aria-label', left ? `Open Bookie, ${left} left today` : 'Open Bookie');
  }
  root.append(base, tokens, launcher, drawer);

  const palette = new Palette(root, () => buildCommands());

  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      renderKeepingFocus();
    });
  }

  function render() {
    tabBar.style.setProperty('--n', String(tabs.length));
    tabBar.style.setProperty('--i', String(tabs.findIndex((t) => t.id === active)));
    mount(tabBar, tabs.map((t) =>
      h('button', { type: 'button', role: 'tab', id: `bk-tab-${t.id}`, 'aria-controls': `bk-panel-${t.id}`, 'aria-selected': String(t.id === active),
        tabindex: t.id === active ? 0 : -1, 'data-f': t.id, onclick: () => { active = t.id; schedule(); } }, icon(t.icon, 14), t.label)));
    for (const t of TABS) containers[t.id].hidden = t.id !== active;
    if (!open) return;
    const el = RENDER[active](ctx);
    const c = containers[active];
    if (c.firstChild !== el || c.childNodes.length !== 1) c.replaceChildren(el);
  }

  /** Re-render without losing the keyboard user's place or a half-typed task. */
  function renderKeepingFocus() {
    const restore = keepFocus(root, drawer);
    render();
    restore();
  }

  function setQuick(v: boolean) {
    quick.hidden = !v;
    quickButton.setAttribute('aria-expanded', String(v));
    renderQuick();
  }

  function renderQuick() {
    if (quick.hidden) return;
    const restore = keepFocus(root, quick);
    mount(quick, renderQuickTheme(ctx));
    restore();
  }

  function setOpen(v: boolean) {
    if (!v) setQuick(false);
    const hadFocus = !v && !!root.activeElement && drawer.contains(root.activeElement);
    open = v;
    drawer.dataset.open = String(v);
    launcher.setAttribute('aria-expanded', String(v));
    launcher.hidden = v || !opts.engine.currentSettings.showSidebarLauncher;
    render();
    if (hadFocus) launcher.focus();
    if (v) queueMicrotask(() => (drawer.querySelector('[aria-selected="true"]') as HTMLElement | null)?.focus());
  }

  let toastTimer: ReturnType<typeof setTimeout>;
  function toast(message: string) {
    root.querySelector('.toast')?.remove();
    const t = h('div', { class: 'toast', role: 'status' }, message);
    root.append(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 2200);
  }

  async function buildCommands(): Promise<Command[]> {
    const mode = opts.engine.current.mode;
    const dark = mode === 'dark';
    const cmds: Command[] = [
      { id: 'dark', group: 'Actions', label: dark ? 'Switch to light mode' : 'Switch to dark mode', keywords: 'dark mode theme night', icon: dark ? 'sun' : 'moon', run: () => toggleDarkMode(dark) },
      { id: 'timer', group: 'Actions', label: 'Start or pause focus timer', keywords: 'pomodoro timer focus', icon: 'timer', run: async () => toast((await toggleTimer()) ? 'Focus timer started' : 'Focus timer paused') },
      { id: 'reset', group: 'Actions', label: 'Reset focus timer', icon: 'rotate-ccw', run: () => resetTimer() },
      { id: 'breathe', group: 'Actions', label: 'Take a breathing break', keywords: 'calm relax', icon: 'wind', run: () => void openBreathing(root, opts.engine.currentSettings.breathing) },
      { id: 'todo', group: 'Actions', label: 'Open to-do list', icon: 'list-todo', run: () => ctx.openTab('today') },
      { id: 'notes', group: 'Actions', label: 'Open notes', icon: 'notebook-pen', run: () => ctx.openTab('notes') },
      { id: 'planner', group: 'Actions', label: 'Open weekly planner', icon: 'calendar', run: () => ctx.openPage('planner', 'week') },
      { id: 'settings', group: 'Actions', label: 'Open Bookie settings', icon: 'settings', run: () => ctx.openPage('options') },
    ];
    if (opts.adapter.capabilities.grades)
      cmds.push({ id: 'grades', group: 'Actions', label: 'Open grades and what-if', icon: 'calculator', run: () => ctx.openTab('grades') });
    for (const c of ctx.courses) {
      const style = opts.engine.currentSettings.courseStyle[c.key];
      cmds.push({ id: `c-${c.key}`, group: 'Courses', label: style?.nickname || c.name, keywords: c.code ?? '', hint: c.scorePercent != null ? `${c.scorePercent.toFixed(1)}%` : undefined,
        dotStyle: slotStyle(courseSlot(c.key, style?.color), mode), run: () => location.assign(c.url) });
    }
    for (const t of ctx.tasks.filter((x) => !x.done).slice(0, 200)) {
      cmds.push({ id: `t-${t.id}`, group: 'Tasks', label: t.title, keywords: t.courseName, hint: t.courseName, icon: 'circle',
        run: () => (t.url ? location.assign(t.url) : ctx.openTab('today')) });
    }
    for (const th of [...BUILT_IN_THEMES, ...opts.engine.customThemes]) {
      cmds.push({ id: `th-${th.id}`, group: 'Themes', label: `Theme: ${th.name}`, hint: th.mode === 'dark' ? 'Dark' : 'Light', icon: 'palette',
        run: () => useTheme(th.id, opts.engine.customThemes, dark) });
    }
    try {
      for (const n of (await notesApi.list()).slice(0, 200)) {
        cmds.push({ id: `n-${n.id}`, group: 'Notes', label: n.title || 'Untitled note', keywords: n.body.slice(0, 400), hint: n.courseName, icon: 'notebook-pen', run: () => ctx.openTab('notes') });
      }
    } catch {
      /* background asleep or reloading: palette still works without notes */
    }
    return cmds;
  }

  tabBar.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    active = tabs[(tabs.findIndex((t) => t.id === active) + step + tabs.length) % tabs.length]!.id;
    render();
    tabBar.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  });

  render();
  launcher.hidden = !opts.engine.currentSettings.showSidebarLauncher;
  const offTheme = opts.engine.onChange((_r, s) => {
    launcher.hidden = open || !s.showSidebarLauncher;
    updateCount();
    renderQuick();
    if (open && active !== 'notes') schedule();
  });

  return {
    host,
    setData(d) {
      if (d.courses) ctx.courses = d.courses;
      if (d.tasks) ctx.tasks = d.tasks;
      if (d.completionLog) ctx.completionLog = d.completionLog;
      updateCount();
      // The notes editor is never re-rendered by background data, to keep the cursor.
      if (open && active !== 'notes' && active !== 'focus') schedule();
    },
    togglePalette: () => palette.toggle(),
    destroy() {
      controller.abort();
      open = false;
      palette.close();
      clearTimeout(toastTimer);
      disposeFocusPanel();
      offTheme();
      unregister();
      document.fonts.delete(font);
      host.remove();
    },
  };
}

const FOCUSABLE = 'input,textarea,select,button,a[href],[tabindex]';

/** Remembers the focused control inside `scope`; the returned function puts focus back on its
 * counterpart after a re-render, along with any text typed into a field that came back empty. */
export function keepFocus(root: DocumentOrShadowRoot, scope: Element): () => void {
  const el = root.activeElement as (HTMLElement & Partial<HTMLInputElement>) | null;
  if (!el || !scope.contains(el)) return () => undefined;
  const label = el.getAttribute('aria-label');
  const index = [...scope.querySelectorAll(FOCUSABLE)].indexOf(el);
  const typed = el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/checkbox|radio/.test(el.type!)) ? el.value : undefined;
  const { selectionStart, selectionEnd } = el;
  return () => {
    let next: typeof el | undefined = el;
    if (!scope.contains(el)) {
      const all = [...scope.querySelectorAll<HTMLElement & Partial<HTMLInputElement>>(FOCUSABLE)];
      const match = label ? all.find((x) => x.tagName === el.tagName && x.getAttribute('aria-label') === label) : undefined;
      next = match ?? all[index];
      if (!next) return;
      // Text only goes back into the same field, never into whatever now sits in its place.
      if (match && typed && next.value === '') next.value = typed;
    }
    if (root.activeElement !== next) next.focus();
    if (typeof selectionStart === 'number' && typeof selectionEnd === 'number' && next.value === typed)
      next.setSelectionRange?.(selectionStart, selectionEnd);
  };
}
