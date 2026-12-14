import type { Task } from '../../core/types';
import { patchSettings } from '../../core/storage';
import { courseLabel, DAY_MS, formatDue, startOfDay } from '../../core/util';
import { groupByDay, isOverdue, subtaskProgress, taskSections, todayProgress, visibleTasks } from '../../features/todo/aggregate';
import { addPersonalTask, addSubtask, deletePersonalTask, parseQuickDue, removeSubtask, setDone, toggleSubtask } from '../../features/todo/actions';
import { currentStreak } from '../../features/todo/streak';
import { courseSlot, slotStyle } from '../../features/themes/course-colors';
import type { UiCtx } from '../context';
import { courseTag, h, icon, iconButton, ring } from '../h';

type Section = 'overdue' | 'upcoming' | 'done';

const state: {
  /** Collapsed sections. The logbook starts closed. */
  closed: Set<Section>;
  expanded: Set<string>;
  /** The task just checked off, so only it bounces (and finishing the day celebrates once). */
  just: { id: string; at: number };
  /** What the ring last showed, to sweep from. */
  ratio: number | undefined;
} = { closed: new Set(['done']), expanded: new Set(), just: { id: '', at: 0 }, ratio: undefined };

const CELEBRATE_MS = 1500;

export function renderToday(ctx: UiCtx): HTMLElement {
  const now = ctx.now();
  const { showEvents } = ctx.engine.currentSettings;
  const tasks = visibleTasks(ctx.tasks, showEvents);
  const prog = todayProgress(tasks, now);
  const streak = currentStreak(ctx.completionLog, now);
  const { overdue, today, upcoming, done } = taskSections(tasks, now);
  const allDone = prog.total > 0 && prog.done === prog.total;
  const from = state.ratio;
  state.ratio = prog.ratio;
  const today0 = startOfDay(now);
  const rows = (list: Task[]) => h('div', { class: 'task-list' }, list.map((t) => taskRow(ctx, t, now)));

  const summary = h(
    'div',
    { class: 'summary' },
    ring(prog.ratio, 44, 4, `${prog.done} of ${prog.total} done today`, from, allDone && now - state.just.at < CELEBRATE_MS),
    h(
      'div',
      { class: 'grow' },
      h('div', { class: 'bk-num', style: 'font-weight:600;font-size:16px' },
        allDone ? 'All done for today' : prog.total ? `${prog.done} of ${prog.total} done today` : 'Nothing due today'),
      h('div', { class: 'row small muted bk-num', style: 'gap:4px', 'data-f': 'streak', title: 'Days in a row with at least one task done' }, icon('flame', 13), `${streak}-day streak`),
    ),
  );

  const addInput = h('input', {
    placeholder: 'New To-Do… (try “Read ch. 5 fri”)',
    'aria-label': 'New task. End with today, tomorrow, a weekday or 12/3 to set a due date.',
    maxlength: 300,
    onkeydown: async (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key !== 'Enter') return;
      const raw = addInput.value.trim();
      if (!raw) return;
      const parsed = parseQuickDue(raw, now);
      const course = ctx.currentCourse();
      addInput.value = ''; // before awaiting: a re-render must not restore submitted text
      await addPersonalTask({
        title: parsed.title || raw,
        dueAt: parsed.dueAt ?? today0 + DAY_MS - 60_000,
        courseKey: course?.key,
        courseName: course?.name,
      });
      ctx.toast('Task added');
    },
  });

  /** A section whose header folds it away. */
  const fold = (id: Section, title: string, count: number, body: () => Node, cls = '') => {
    if (!count) return null;
    const open = !state.closed.has(id);
    return h('section', { class: 'sec' },
      h('button', { type: 'button', class: `sec-head ${cls}`, 'aria-expanded': String(open), onclick: () => {
        if (open) state.closed.add(id);
        else state.closed.delete(id);
        ctx.rerender();
      } }, title, h('span', { class: 'n bk-num' }, String(count)), icon(open ? 'chevron-down' : 'chevron-right', 14)),
      open ? body() : null);
  };

  return h(
    'div',
    { class: 'stack', style: 'gap:16px' },
    summary,
    fold('overdue', 'Overdue', overdue.length, () => rows(overdue), 'danger'),
    h('section', { class: 'sec' },
      h('h3', { class: 'sec-head' }, 'Today'),
      h('label', { class: 'quick' }, icon('plus'), addInput),
      today.length ? rows(today) : emptyState(ctx)),
    fold('upcoming', 'Upcoming', upcoming.length, () =>
      h('div', null, groupByDay(upcoming).map((g) =>
        h('div', null,
          h('div', { class: 'day-head' }, g.day === null ? 'No date' : dayLabel(g.day, today0)),
          rows(g.tasks))))),
    fold('done', 'Logbook', done.length, () => rows(done)),
    // Only offered when the LMS actually sent calendar events.
    ctx.tasks.some((t) => t.itemType === 'event')
      ? h('button', { type: 'button', class: 'btn btn-ghost btn-sm', 'aria-pressed': String(showEvents), onclick: () => void patchSettings({ showEvents: !showEvents }) },
          icon('calendar', 14), showEvents ? 'Hide calendar events' : 'Show calendar events')
      : null,
  );
}

function emptyState(ctx: UiCtx): HTMLElement {
  return h('div', { class: 'empty' }, h('p', null, ctx.adapter.capabilities.lmsTasks
    ? 'Nothing due today. Enjoy the quiet, or add a to-do.'
    : `${ctx.adapter.label} doesn’t share due dates with extensions, so add your own tasks above.`));
}

function dayLabel(day: number, today0: number): string {
  const diff = Math.round((day - today0) / DAY_MS);
  if (diff === 1) return 'Tomorrow';
  return new Date(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
}

export function taskRow(ctx: UiCtx, t: Task, now: number): HTMLElement {
  const custom = t.courseKey ? ctx.engine.currentSettings.courseStyle[t.courseKey] : undefined;
  const slot = courseSlot(t.courseKey, custom?.color);
  const courseName = custom?.nickname || (t.courseName && courseLabel(t.courseName));
  const mode = ctx.engine.current.mode;
  const expanded = state.expanded.has(t.id);
  const overdue = isOverdue(t, now);
  const sub = subtaskProgress(t);

  const check = h('input', {
    type: 'checkbox',
    class: 'check',
    checked: t.done,
    'aria-label': `Mark “${t.title}” ${t.done ? 'not done' : 'done'}`,
    onchange: () => {
      if (!t.done) state.just = { id: t.id, at: ctx.now() };
      void setDone(t, !t.done);
    },
  });

  const points = t.pointsPossible ? `${t.title} (${t.pointsPossible} pts)` : t.title;
  const title = t.url
    ? h('a', { class: 'task-title', href: t.url, title: points }, t.title)
    : h('span', { class: 'task-title', title: points }, t.title);

  const meta = h(
    'div',
    { class: 'task-meta' },
    courseName ? courseTag(slotStyle(slot, mode), courseName, t.courseName) : null,
    t.itemType === 'event' ? h('span', { class: 'row', style: 'gap:4px' }, icon('calendar', 13), 'Event') : null,
    t.dueAt !== undefined ? h('span', { class: `bk-num${overdue ? ' danger' : ''}` }, overdue ? `Overdue, ${formatDue(t.dueAt, now)}` : formatDue(t.dueAt, now)) : null,
    sub ? h('span', { class: 'bk-num' }, `${sub} steps`) : null,
  );

  const body = h('div', { class: 'grow' }, title, meta, expanded ? subtaskEditor(ctx, t) : null);

  return h(
    'div',
    {
      class: 'task',
      'data-done': String(t.done),
      'data-just': state.just.id === t.id && t.done && now - state.just.at < CELEBRATE_MS,
    },
    check,
    body,
    h('div', { class: 'task-actions' },
      ctx.canPeek(t.url) ? iconButton('eye', `Peek “${t.title}”`, () => void ctx.peek(t.url), 'btn btn-ghost btn-icon btn-sm') : null,
      iconButton(expanded ? 'chevron-down' : 'chevron-right', expanded ? 'Hide steps' : 'Break into steps', () => {
        if (expanded) state.expanded.delete(t.id);
        else state.expanded.add(t.id);
        ctx.rerender();
      }, 'btn btn-ghost btn-icon btn-sm'),
      t.source === 'personal'
        ? iconButton('trash-2', `Delete “${t.title}”`, () => void deletePersonalTask(t.id), 'btn btn-ghost btn-icon btn-sm')
        : null),
  );
}

function subtaskEditor(ctx: UiCtx, t: Task): HTMLElement {
  const input = h('input', {
    class: 'input input-sm',
    placeholder: 'Add a step and press Enter',
    'aria-label': `New step for ${t.title}`,
    maxlength: 200,
    onkeydown: async (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Enter' && input.value.trim()) {
        const step = input.value;
        input.value = '';
        await addSubtask(t, step);
        ctx.rerender();
      }
    },
  });
  return h(
    'div',
    null,
    h(
      'ul',
      { class: 'subtasks' },
      t.subtasks.map((s) =>
        h('li', null,
          h('input', { type: 'checkbox', class: 'check', checked: s.done, 'aria-label': s.title, onchange: () => void toggleSubtask(t, s.id) }),
          h('span', { class: `grow${s.done ? ' muted' : ''}`, style: s.done ? 'text-decoration:line-through' : undefined }, s.title),
          iconButton('x', `Remove step ${s.title}`, () => void removeSubtask(t, s.id), 'btn btn-ghost btn-icon btn-sm'),
        ),
      ),
    ),
    h('div', { style: 'margin-top:6px' }, input),
  );
}
