import { useState } from 'preact/hooks';
import { completionLogItem, patchSettings, type Settings } from '../../core/storage';
import type { Course, Task } from '../../core/types';
import { courseLabel } from '../../core/util';
import type { ThemeMode } from '../../features/themes/types';
import { addPersonalTask } from '../../features/todo/actions';
import { groupByDay, isOverdue, todayProgress, visibleTasks } from '../../features/todo/aggregate';
import { currentStreak } from '../../features/todo/streak';
import { Icon, Ring, Section, TaskItem } from '../../pages/components';
import { useItem } from '../../pages/hooks';
import { popupChecklist, quickAddTask } from './model';

export function TodayTab({ tasks: all, courses, settings, mode, now }: { tasks: Task[]; courses: Course[]; settings: Settings; mode: ThemeMode; now: number }) {
  const log = useItem(completionLogItem);
  const [form, setForm] = useState({ title: '', date: '', courseKey: '' });
  const [added, setAdded] = useState<Task>();
  const tasks = visibleTasks(all, settings.showEvents);
  const prog = todayProgress(tasks, now);
  const streak = currentStreak(log ?? {}, now);
  const allDone = prog.total > 0 && prog.done === prog.total;
  const list = popupChecklist(tasks, now, added?.id);
  const overdue = list.today.filter((t) => isOverdue(t, now));
  const today = list.today.filter((t) => !isOverdue(t, now));
  const typing = !!(form.title.trim() || form.date || form.courseKey);

  const add = async () => {
    const input = quickAddTask(form, courses, now);
    if (!input) return;
    setForm({ ...form, title: '', date: '' });
    setAdded(await addPersonalTask(input));
  };
  const rows = (items: Task[]) => (
    <ul class="task-rows">{items.map((t) => <TaskItem key={t.id} task={t} now={now} mode={mode} courseStyle={settings.courseStyle} />)}</ul>
  );
  const field = (k: keyof typeof form) => (e: Event) => setForm({ ...form, [k]: (e.target as HTMLInputElement).value });
  const dayName = (day: number | null) => (day === null ? 'No date' : new Date(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' }));

  return (
    <>
      <section class="flex items-center gap-3 px-1.5">
        <Ring ratio={prog.ratio} size={40} stroke={4} label={`${prog.done} of ${prog.total} done today`} celebrate={allDone} />
        <div class="min-w-0 flex-1">
          <div class="text-base font-semibold tabular-nums">{allDone ? 'All done for today' : prog.total ? `${prog.done} of ${prog.total} done today` : 'Nothing due today'}</div>
          <div class="flex items-center gap-1 text-xs text-bk-muted tabular-nums" data-f="streak" title="Days in a row with at least one task done"><Icon name="flame" size={13} />{streak}-day streak</div>
        </div>
      </section>

      <form class="flex shrink-0 flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <label class="quick">
          <Icon name="plus" />
          <input placeholder="New To-Do…" aria-label="New task title" maxLength={300} value={form.title} onInput={field('title')} />
          {form.title.trim() ? <button type="submit" class="btn" data-size="sm">Add</button> : null}
        </label>
        {typing ? (
          <div class="flex gap-2">
            <input class="input w-40 tabular-nums" type="date" aria-label="Due date (optional)" value={form.date} onInput={field('date')} />
            <select class="select min-w-0 flex-1" aria-label="Course (optional)" value={form.courseKey} onChange={field('courseKey')}>
              <option value="">No course</option>
              {courses.map((c) => <option key={c.key} value={c.key}>{settings.courseStyle[c.key]?.nickname || courseLabel(c.name)}</option>)}
            </select>
          </div>
        ) : null}
        {added ? <p class="px-1.5 text-xs text-bk-muted" role="status">Added “{added.title}”{added.dueAt === undefined ? ' with no due date' : ''}.</p> : null}
      </form>

      {overdue.length ? <Section title="Overdue" count={overdue.length} fold danger>{rows(overdue)}</Section> : null}
      <Section title="Today" count={today.length}>
        {today.length ? rows(today) : <p class="px-1.5 py-3 text-bk-muted">Nothing due today. Add a to-do above, or open your LMS to sync due dates.</p>}
      </Section>
      {list.later.length ? (
        <Section title="Upcoming">
          {groupByDay(list.later).map((g) => (
            <div key={g.day ?? 'none'}>
              <h3 class="day-head">{dayName(g.day)}</h3>
              {rows(g.tasks)}
            </div>
          ))}
        </Section>
      ) : null}
      {all.some((t) => t.itemType === 'event') ? (
        <button type="button" class="btn self-start" data-variant="ghost" data-size="sm" aria-pressed={settings.showEvents} onClick={() => void patchSettings({ showEvents: !settings.showEvents })}>
          <Icon name="calendar" size={14} />{settings.showEvents ? 'Hide calendar events' : 'Show calendar events'}
        </button>
      ) : null}
    </>
  );
}
