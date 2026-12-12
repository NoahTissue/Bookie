import type { LmsSnapshot, Task } from '../../core/types';
import type { LmsTaskState } from '../../core/storage';
import { DAY_MS, startOfDay } from '../../core/util';

/**
 * One list from every LMS snapshot plus personal tasks. Local completion state wins over
 * the LMS's own (Bookie never writes completion back), and LMS-side completion counts as
 * done unless the user explicitly un-checked it.
 */
export function mergeTasks(
  snapshots: LmsSnapshot[],
  personal: Task[],
  state: Record<string, LmsTaskState>,
): Task[] {
  const lms = new Map<string, Task>();
  // Oldest first, so a newer snapshot's copy of the same item wins.
  for (const snap of [...snapshots].sort((a, b) => a.fetchedAt - b.fetchedAt)) {
    for (const t of snap.tasks) lms.set(t.id, t);
  }
  const seen = new Map<string, Task>();
  for (const t of dedupeLmsTasks([...lms.values()], state)) {
    const s = state[t.id];
    const done = s ? s.done : !!t.lmsComplete;
    seen.set(t.id, { ...t, done, doneAt: s?.doneAt, subtasks: s?.subtasks ?? t.subtasks ?? [] });
  }
  for (const t of personal) seen.set(t.id, { ...t, subtasks: t.subtasks ?? [] });
  return sortTasks([...seen.values()]);
}

/**
 * Canvas repeats one entry per course section (the same survey or event many times over).
 * Items with the same course, title and due date become one. Events only need the same day;
 * assignments need the same time, so two real quizzes on one day both stay. Without a due date
 * there is nothing to match on, so those are left alone. The copy the user has already touched
 * survives, so their check mark isn't lost.
 */
export function dedupeLmsTasks(tasks: Task[], state: Record<string, LmsTaskState> = {}): Task[] {
  const groups = new Map<string, Task>();
  const ranked = [...tasks].sort((a, b) => Number(!!state[b.id]) - Number(!!state[a.id]) || a.id.localeCompare(b.id));
  for (const t of ranked) {
    const origin = t.id.split('|')[0];
    const title = t.title.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
    const due = t.dueAt === undefined ? t.id : t.itemType === 'event' ? startOfDay(t.dueAt) : t.dueAt;
    const key = JSON.stringify([origin, t.courseKey ?? t.courseName ?? '', t.itemType ?? 'assignment', title, due]);
    const kept = groups.get(key);
    if (!kept) groups.set(key, t);
    else if (t.lmsComplete && !kept.lmsComplete) groups.set(key, { ...kept, lmsComplete: true });
  }
  return [...groups.values()];
}

/** The to-do lists can leave calendar events out. */
export function visibleTasks(tasks: Task[], showEvents: boolean): Task[] {
  return showEvents ? tasks : tasks.filter((t) => t.itemType !== 'event');
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    const da = a.dueAt ?? Infinity;
    const db = b.dueAt ?? Infinity;
    if (da !== db) return da - db;
    return a.title.localeCompare(b.title);
  });
}

export type TaskView = 'today' | 'upcoming' | 'overdue' | 'completed' | 'all';

export function isOverdue(t: Task, now: number): boolean {
  // An event that has passed is over, not late.
  return !t.done && t.itemType !== 'event' && t.dueAt !== undefined && t.dueAt < now;
}

export function filterTasks(tasks: Task[], view: TaskView, now: number): Task[] {
  const today0 = startOfDay(now);
  const tomorrow0 = today0 + DAY_MS;
  switch (view) {
    case 'today':
      // Due today (done or not), plus overdue work still open, plus anything finished today.
      return tasks.filter(
        (t) =>
          (t.dueAt !== undefined && t.dueAt >= today0 && t.dueAt < tomorrow0) ||
          isOverdue(t, now) ||
          (t.done && t.doneAt !== undefined && t.doneAt >= today0),
      );
    case 'upcoming':
      return tasks.filter((t) => !t.done && (t.dueAt === undefined || t.dueAt >= tomorrow0));
    case 'overdue':
      return tasks.filter((t) => isOverdue(t, now));
    case 'completed':
      return tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
    case 'all':
      return tasks;
  }
}

/** The to-do lists' sections; every task lands in exactly one. Work finished today stays
 * under Today until the day is over. */
export function taskSections(tasks: Task[], now: number) {
  const overdue = filterTasks(tasks, 'overdue', now);
  const today = filterTasks(tasks, 'today', now).filter((t) => !isOverdue(t, now));
  const shown = new Set(today);
  return {
    overdue,
    today,
    upcoming: filterTasks(tasks, 'upcoming', now).filter((t) => !shown.has(t)),
    done: filterTasks(tasks, 'completed', now).filter((t) => !shown.has(t)),
  };
}

/** Upcoming tasks grouped by local day for the agenda. */
export function groupByDay(tasks: Task[]): { day: number | null; tasks: Task[] }[] {
  const groups = new Map<number | null, Task[]>();
  for (const t of tasks) {
    const k = t.dueAt === undefined ? null : startOfDay(t.dueAt);
    const list = groups.get(k);
    if (list) list.push(t);
    else groups.set(k, [t]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a ?? Infinity) - (b ?? Infinity))
    .map(([day, list]) => ({ day, tasks: list }));
}

/** Progress for the ring: share of today's tasks (and their subtasks) that are done. */
export function todayProgress(tasks: Task[], now: number): { done: number; total: number; ratio: number } {
  const today = filterTasks(tasks, 'today', now);
  let done = 0;
  let total = 0;
  for (const t of today) {
    if (t.subtasks.length) {
      total += t.subtasks.length;
      done += t.done ? t.subtasks.length : t.subtasks.filter((s) => s.done).length;
    } else {
      total += 1;
      done += t.done ? 1 : 0;
    }
  }
  return { done, total, ratio: total ? done / total : 0 };
}

export function subtaskProgress(t: Task): string | null {
  if (!t.subtasks.length) return null;
  return `${t.subtasks.filter((s) => s.done).length}/${t.subtasks.length}`;
}
