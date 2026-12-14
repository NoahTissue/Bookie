import type { LmsAdapter } from '../adapters/types';
import { send } from '../core/messages';
import { classIndexItem, newItemsItem, sidebarTabItem, type Settings } from '../core/storage';
import { freshIds, markAllSeen } from '../features/news/whats-new';
import type { Course, Task } from '../core/types';
import { courseLabel } from '../core/util';
import { openBreathing } from '../features/focus/breathing';
import { resetTimer, toggleDarkMode, toggleTimer, useTheme } from '../features/focus/controller';
import type { Command } from '../features/palette/palette';
import { Palette } from '../features/palette/palette';
import { notesApi } from '../features/notes/remote';
import { courseSlot, slotStyle } from '../features/themes/course-colors';
import type { ThemeEngine } from '../features/themes/engine';
import { BUILT_IN_THEMES } from '../features/themes/presets';
import { loadClassIndex } from '../features/search/class-index';
import { filterTasks, visibleTasks } from '../features/todo/aggregate';
import type { TabId, UiCtx, View } from './context';
import { h, icon, iconButton, motion, OUT, SPRING, type IconName } from './h';
import { createPeek, KIND_ICON, KIND_TINT } from './peek-ui';
import { disposeFocusPanel, renderFocus } from './panels/focus';
import { renderGrades } from './panels/grades';
import { disposeMorePanel, renderMore } from './panels/more';
import { renderNotes } from './panels/notes';
import { disposeThemesPanel, renderThemes } from './panels/themes';
import { renderToday } from './panels/today';
import { SHADOW_CSS } from './shadow-css';
import { BUTTON_EYES, WORDMARK_EYES } from './eyes';

/** Themes first, then class work, then everything else under More. */
const TABS: { id: TabId; label: string; icon: IconName }[] = [
  { id: 'themes', label: 'Themes', icon: 'palette' },
  { id: 'today', label: 'To-do', icon: 'list-todo' },
  { id: 'grades', label: 'Grades', icon: 'graduation-cap' },
  { id: 'more', label: 'More', icon: 'layers' },
];
const SUB = { focus: { title: 'Focus timer', render: renderFocus }, notes: { title: 'Notes', render: renderNotes } } as const;
type Sub = keyof typeof SUB;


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
  let returnFocus: HTMLElement | null = null;
  let active: TabId = 'themes';
  let sub: Sub | null = null;
  void sidebarTabItem.getValue().then((t) => { if (!open && TABS.some((x) => x.id === t)) active = t as TabId; });
  // Platforms that don't expose grades (Classroom, DOM-only adapters) get no Grades tab.
  const tabs = TABS.filter((t) => t.id !== 'grades' || opts.adapter.capabilities.grades);
  const containers = Object.fromEntries(TABS.map((t) => [t.id, h('div', { role: 'tabpanel', id: `bk-panel-${t.id}`, 'aria-labelledby': `bk-tab-${t.id}`, hidden: true })])) as Record<TabId, HTMLDivElement>;
  // Focus and Notes keep their elements (a playing music frame, a half-typed note).
  const subSlots = { focus: h('div'), notes: h('div') };
  const subViews = Object.fromEntries((Object.keys(SUB) as Sub[]).map((k) => [k, h('div', { class: 'subview' },
    h('div', { class: 'sub-head' },
      h('button', { type: 'button', class: 'btn btn-ghost btn-sm back', onclick: () => go('more') }, icon('chevron-left'), 'More'),
      h('h2', null, SUB[k].title)),
    subSlots[k])])) as unknown as Record<Sub, HTMLElement>;
  const isCanvas = opts.adapter.platform === 'canvas';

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
    openTab: (v) => {
      go(v);
      setOpen(true);
    },
    peek: (href) => peek.open(href ?? ''),
    canPeek: (href) => peek.canPeek(href),
    toast,
    openPage: (page, hash) => void send({ type: 'open:page', page, hash }).catch(() => toast('Reload the page to reconnect Bookie.')),
    now: () => Date.now(),
  };

  const tabButtons = tabs.map((t) =>
    h('button', { type: 'button', role: 'tab', id: `bk-tab-${t.id}`, 'aria-controls': `bk-panel-${t.id}`,
      'data-f': t.id, onclick: () => go(t.id) }, icon(t.icon, 18), h('span', null, t.label)));
  const tabBar = h('div', { class: 'seg', role: 'tablist', 'aria-label': 'Bookie sections', style: `--n:${tabs.length}` }, tabButtons);
  const darkButton = iconButton('moon', 'Toggle dark mode', () => {
    motion(darkButton, [{ transform: 'rotate(-40deg) scale(.8)' }, { transform: 'none' }], { duration: 500, easing: SPRING });
    void toggleDarkMode(opts.engine.current.mode === 'dark');
  });
  const body = h('div', { class: 'drawer-body' }, Object.values(containers));
  const drawer = h(
    'aside',
    { class: 'drawer', id: 'bk-drawer', 'aria-label': 'Bookie', 'data-open': 'false',
      onkeydown: (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        if (sub) go('more');
        else setOpen(false);
      } },
    h('header', { class: 'drawer-head' },
      h('span', { class: 'brand-lockup' }, h('span', { class: 'brand-eyes', html: WORDMARK_EYES }), h('img', { class: 'brand', alt: 'Bookie', height: 26, src: browser.runtime.getURL('/wordmark.png') })),
      h('span', { class: 'grow' }),
      iconButton('search', isCanvas ? 'Search your classes (Ctrl+K)' : 'Command palette (Ctrl+K)', () => palette.toggle()),
      darkButton,
      iconButton('x', 'Close Bookie', () => setOpen(false))),
    h('div', { class: 'drawer-tabs' }, tabBar),
    body,
    h('footer', { class: 'drawer-foot' },
      h('button', { type: 'button', class: 'foot-search', onclick: () => palette.toggle() },
        h('span', { class: 'kbd' }, navigator.platform.includes('Mac') ? '⌘' : 'Ctrl'), h('span', { class: 'kbd' }, 'K'),
        isCanvas ? ' Search your classes' : ' Commands'),
      h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); ctx.openPage('options'); } }, 'Settings')),
  );
  const count = h('span', { class: 'bk-launcher-count', 'aria-hidden': 'true', hidden: true });
  const launcher = h('button', { class: 'launcher', type: 'button', 'aria-label': 'Open Bookie', 'aria-controls': drawer.id,
    'aria-expanded': 'false', onclick: () => setOpen(!open) }, h('span', { class: 'bk-launcher-eyes', 'aria-hidden': 'true', html: BUTTON_EYES }), count);

  // An idle blink every 4 to 8 seconds, so students notice the button. Nothing runs between blinks.
  let blinkTimer = 0;
  const idleBlink = () => {
    blinkTimer = window.setTimeout(() => {
      if (!launcher.hidden && !document.hidden && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        launcher.dataset.blink = '';
        window.setTimeout(() => delete launcher.dataset.blink, 500);
      }
      idleBlink();
    }, 4000 + Math.random() * 4000);
  };
  idleBlink();

  function updateLauncher(s: Settings) {
    launcher.hidden = open || s.launcherVisibility === 'hidden';
    launcher.dataset.visibility = s.launcherVisibility;
    updateCount();
  }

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
  const peek = createPeek(root, host, opts.origin, () => isCanvas && opts.engine.currentSettings.peek);

  let pending = false;
  function schedule() {
    if (pending) return;
    pending = true;
    queueMicrotask(() => {
      pending = false;
      renderKeepingFocus();
    });
  }

  /** Switch section (or open Focus/Notes under More), sliding the new panel in from its side. */
  function go(v: View) {
    const next: TabId = v === 'focus' || v === 'notes' ? 'more' : v;
    const nextSub = v === 'focus' || v === 'notes' ? v : null;
    if (next === active && nextSub === sub) return;
    const from = tabs.findIndex((t) => t.id === active);
    const to = tabs.findIndex((t) => t.id === next);
    const dir = to !== from ? Math.sign(to - from) : nextSub ? 1 : -1;
    active = next;
    sub = nextSub;
    void sidebarTabItem.setValue(active);
    render();
    body.scrollTop = 0;
    if (open) motion(containers[active], [{ opacity: 0, transform: `translateX(${dir * 22}px)` }, { opacity: 1, transform: 'none' }], { duration: 340, easing: OUT });
  }

  function panel(): HTMLElement {
    switch (active) {
      case 'themes': return renderThemes(ctx);
      case 'today': return renderToday(ctx);
      case 'grades': return renderGrades(ctx);
      case 'more': {
        if (!sub) return renderMore(ctx, (s) => go(s), () => palette.toggle());
        const inner = SUB[sub].render(ctx);
        if (subSlots[sub].firstChild !== inner) subSlots[sub].replaceChildren(inner);
        return subViews[sub];
      }
    }
  }

  function render() {
    const selected = tabs.findIndex((t) => t.id === active);
    tabBar.style.setProperty('--i', String(selected));
    drawer.dataset.motion = opts.engine.currentSettings.motion;
    // Keep the icons mounted so updating a panel doesn't replay the selected tab's animation.
    tabButtons.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === selected));
      button.tabIndex = i === selected ? 0 : -1;
    });
    for (const t of TABS) containers[t.id].hidden = t.id !== active;
    if (!open) return;
    const el = panel();
    const c = containers[active];
    if (c.firstChild !== el || c.childNodes.length !== 1) c.replaceChildren(el);
  }

  /** Re-render without losing the keyboard user's place or a half-typed task. */
  function renderKeepingFocus() {
    const restore = keepFocus(root, drawer);
    render();
    restore();
  }

  function setOpen(v: boolean) {
    const hadFocus = !v && !!root.activeElement && drawer.contains(root.activeElement);
    if (v && !open) returnFocus = (root.activeElement ?? document.activeElement) as HTMLElement | null;
    open = v;
    drawer.dataset.open = String(v);
    launcher.setAttribute('aria-expanded', String(v));
    launcher.hidden = v || opts.engine.currentSettings.launcherVisibility === 'hidden';
    render();
    if (hadFocus) (launcher.hidden ? returnFocus : launcher)?.focus();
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
      { id: 'sidebar', group: 'Actions', label: 'Open Bookie sidebar', keywords: 'open drawer launcher button', icon: 'layers', run: () => setOpen(true) },
      { id: 'dark', group: 'Actions', label: dark ? 'Switch to light mode' : 'Switch to dark mode', keywords: 'dark mode theme night', icon: dark ? 'sun' : 'moon', run: () => toggleDarkMode(dark) },
      { id: 'timer', group: 'Actions', label: 'Start or pause focus timer', keywords: 'pomodoro timer focus', icon: 'timer', run: async () => toast((await toggleTimer()) ? 'Focus timer started' : 'Focus timer paused') },
      { id: 'reset', group: 'Actions', label: 'Reset focus timer', icon: 'rotate-ccw', run: () => resetTimer() },
      { id: 'breathe', group: 'Actions', label: 'Take a breathing break', keywords: 'calm relax', icon: 'wind', run: () => void openBreathing(root, opts.engine.currentSettings.breathing) },
      { id: 'themes', group: 'Actions', label: 'Change theme', keywords: 'colors look', icon: 'palette', run: () => ctx.openTab('themes') },
      { id: 'todo', group: 'Actions', label: 'Open to-do list', icon: 'list-todo', run: () => ctx.openTab('today') },
      { id: 'notes', group: 'Actions', label: 'Open notes', icon: 'notebook-pen', run: () => ctx.openTab('notes') },
      { id: 'planner', group: 'Actions', label: 'Open weekly planner', icon: 'calendar', run: () => ctx.openPage('planner', 'week') },
      { id: 'settings', group: 'Actions', label: 'Open Bookie settings', icon: 'settings', run: () => ctx.openPage('options') },
    ];
    if (opts.adapter.capabilities.grades)
      cmds.push({ id: 'grades', group: 'Actions', label: 'Open grades and what-if', icon: 'calculator', run: () => ctx.openTab('grades') });
    if (isCanvas && (opts.engine.currentSettings.classSearch || opts.engine.currentSettings.whatsNew)) cmds.push(...(await classCommands()));
    for (const c of ctx.courses) {
      const style = opts.engine.currentSettings.courseStyle[c.key];
      cmds.push({ id: `c-${c.key}`, group: 'Courses', label: style?.nickname || c.name, keywords: c.code ?? '', hint: c.scorePercent != null ? `${c.scorePercent.toFixed(1)}%` : undefined,
        icon: 'graduation-cap', dotStyle: slotStyle(courseSlot(c.key, style?.color), mode), run: () => location.assign(c.url) });
    }
    for (const t of ctx.tasks.filter((x) => !x.done).slice(0, 200)) {
      cmds.push({ id: `t-${t.id}`, group: 'Tasks', label: t.title, keywords: t.courseName, hint: t.courseName, icon: 'list-todo', tint: '#10B981',
        run: () => (t.url ? location.assign(t.url) : ctx.openTab('today')) });
    }
    for (const th of [...BUILT_IN_THEMES, ...opts.engine.customThemes]) {
      cmds.push({ id: `th-${th.id}`, group: 'Themes', label: `Theme: ${th.name}`, hint: th.mode === 'dark' ? 'Dark' : 'Light', icon: 'palette', tint: th.colors.accent,
        run: () => useTheme(th.id, opts.engine.customThemes, dark) });
    }
    try {
      for (const n of (await notesApi.list()).slice(0, 200)) {
        cmds.push({ id: `n-${n.id}`, group: 'Notes', label: n.title || 'Untitled note', keywords: n.body.slice(0, 400), hint: n.courseName, icon: 'notebook-pen', tint: '#EAB308', run: () => ctx.openTab('notes') });
      }
    } catch {
      /* background asleep or reloading: palette still works without notes */
    }
    return cmds;
  }

  /** Every module item, page, file and assignment: this class's when you're in one, else all of
   * them. Stale classes are re-read in the background and the open palette fills in. */
  let indexing = false;
  const SECTIONS: [string, string, IconName][] = [['Modules', 'modules', 'layers'], ['Assignments', 'assignments', 'clipboard-list'], ['Discussions', 'discussion_topics', 'messages-square'],
    ['Announcements', 'announcements', 'megaphone'], ['Grades', 'grades', 'graduation-cap'], ['Quizzes', 'quizzes', 'circle-help'], ['Files', 'files', 'file'],
    ['Pages', 'pages', 'file-text'], ['Syllabus', 'assignments/syllabus', 'notebook-pen'], ['People', 'users', 'users']];
  async function classCommands(): Promise<Command[]> {
    const s = opts.engine.currentSettings;
    const [index, seen] = await Promise.all([classIndexItem.getValue(), s.whatsNew ? newItemsItem.getValue() : Promise.resolve({} as Record<string, Record<string, number>>)]);
    const here = ctx.currentCourse();
    // Every class is searchable from anywhere; the one you're in comes first and wins ties.
    const courses = here ? [here, ...ctx.courses.filter((c) => c.key !== here.key)] : ctx.courses;
    const out: Command[] = [];
    const now = Date.now();
    let anyNew = false;
    for (const c of courses) {
      const name = s.courseStyle[c.key]?.nickname || courseLabel(c.name);
      const isHere = c.key === here?.key;
      const fresh = freshIds(seen[c.key], now);
      for (const it of index[c.key]?.items ?? []) {
        const isNew = fresh.has(it.id);
        if (!isNew && !s.classSearch) continue;
        anyNew ||= isNew && (!here || isHere);
        out.push({ id: `k-${c.key}-${it.id}`, group: isNew ? 'New' : 'Class', label: it.title, keywords: `${it.module ?? ''} ${name} ${c.code ?? ''} ${it.kind}${isNew ? ' new' : ''}`,
          hint: isHere ? it.module : name, icon: KIND_ICON[it.kind], tint: KIND_TINT[it.kind], run: () => location.assign(it.url), boost: isHere ? 8 : 0,
          // Elsewhere, another class's items wait for a query; What's New ones show either way.
          searchOnly: !isNew && !!here && !isHere,
          peek: peek.canPeek(it.url) ? () => void peek.open(it.url) : undefined });
      }
      if (s.classSearch) {
        for (const [label, path, ic] of SECTIONS) {
          out.push({ id: `s-${c.key}-${path}`, group: 'Courses', label: `${name}: ${label}`, keywords: `${c.code ?? ''} ${c.name} ${label}`, icon: ic,
            dotStyle: slotStyle(courseSlot(c.key, s.courseStyle[c.key]?.color), opts.engine.current.mode), boost: isHere ? 8 : 0, searchOnly: true, run: () => location.assign(`${c.url.replace(/\/$/, '')}/${path}`) });
        }
      }
    }
    if (anyNew) out.push({ id: 'a-seen', group: 'Actions', label: here ? 'Mark this class as seen' : 'Mark everything as seen', icon: 'check',
      run: () => markAllSeen(here?.key) });
    const stale = courses.filter((c) => !index[c.key] || Date.now() - index[c.key]!.at > 30 * 60_000).slice(0, 10);
    if (stale.length && !indexing) {
      indexing = true;
      void (async () => {
        for (const c of stale) {
          if (controller.signal.aborted) break;
          await loadClassIndex(opts.origin, c.id).catch(() => undefined);
          await palette.refresh();
        }
      })().finally(() => { indexing = false; });
    }
    return out;
  }

  tabBar.addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    e.stopPropagation();
    go(tabs[(tabs.findIndex((t) => t.id === active) + step + tabs.length) % tabs.length]!.id);
    tabBar.querySelector<HTMLElement>('[aria-selected="true"]')?.focus();
  });

  render();
  updateLauncher(opts.engine.currentSettings);
  const offTheme = opts.engine.onChange((_r, s) => {
    updateLauncher(s);
    if (open && !sub) schedule();
  });

  return {
    host,
    setData(d) {
      if (d.courses) ctx.courses = d.courses;
      if (d.tasks) ctx.tasks = d.tasks;
      if (d.completionLog) ctx.completionLog = d.completionLog;
      updateCount();
      // The notes editor is never re-rendered by background data, to keep the cursor.
      if (open && !sub) schedule();
    },
    togglePalette: () => palette.toggle(),
    destroy() {
      controller.abort();
      open = false;
      palette.close();
      clearTimeout(toastTimer);
      disposeFocusPanel();
      disposeThemesPanel();
      disposeMorePanel();
      peek.destroy();
      clearTimeout(blinkTimer);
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
