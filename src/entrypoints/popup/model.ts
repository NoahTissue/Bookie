import type { Course, Task } from '../../core/types';
import { parseDateKey } from '../../core/util';
import { filterTasks } from '../../features/todo/aggregate';
import { parseQuickDue } from '../../features/todo/actions';

/** Pure logic behind the popup (unit tested). */

/** Themes first, then class stuff, then everything else. */
export const POPUP_TABS = [
  { id: 'themes', label: 'Themes', icon: 'palette' },
  { id: 'today', label: 'To-do', icon: 'list-todo' },
  { id: 'grades', label: 'Grades', icon: 'graduation-cap' },
  { id: 'more', label: 'More', icon: 'layers' },
] as const;
export type PopupTab = (typeof POPUP_TABS)[number]['id'];

const TAB_KEY = 'bk-popup-tab';
/** The tab the popup opened on last time (Themes the first time). */
export function lastPopupTab(store: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): PopupTab {
  const saved = store?.getItem(TAB_KEY);
  return POPUP_TABS.find((t) => t.id === saved)?.id ?? 'themes';
}
export function rememberPopupTab(tab: PopupTab, store: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage) {
  try { store?.setItem(TAB_KEY, tab); } catch { /* storage full or blocked: only the default tab is lost */ }
}

export const PRESETS = [
  { label: '25 / 5', work: 25, short: 5, long: 15 },
  { label: '50 / 10', work: 50, short: 10, long: 20 },
];

/** The quick-add form. A picked date wins; otherwise a trailing "fri" or "12/3" counts. */
export function quickAddTask(form: { title: string; date: string; courseKey: string }, courses: Course[], now: number) {
  const raw = form.title.trim();
  if (!raw) return null;
  const course = courses.find((c) => c.key === form.courseKey);
  const parsed = form.date ? { title: raw, dueAt: parseDateKey(form.date).setHours(23, 59, 0, 0) } : parseQuickDue(raw, now);
  return { title: parsed.title || raw, dueAt: parsed.dueAt, courseKey: course?.key, courseName: course?.name };
}

/** Today's work plus the next few items. A just-added task is always listed, wherever it sorts. */
export function popupChecklist(tasks: Task[], now: number, pinned?: string, limit = 4) {
  const today = filterTasks(tasks, 'today', now);
  const upcoming = filterTasks(tasks, 'upcoming', now);
  const later = upcoming.slice(0, limit);
  const extra = upcoming.find((t) => t.id === pinned);
  if (extra && !later.includes(extra)) later.push(extra);
  return { today, later };
}
