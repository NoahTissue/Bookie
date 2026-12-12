import { useState } from 'preact/hooks';
import type { Settings } from '../../core/storage';
import type { Course, Task } from '../../core/types';
import { DAY_MS, startOfDay } from '../../core/util';
import type { ThemeMode } from '../../features/themes/types';
import { addPersonalTask, parseQuickDue } from '../../features/todo/actions';
import { groupByDay, taskSections, todayProgress } from '../../features/todo/aggregate';
import { bestStreak, currentStreak } from '../../features/todo/streak';
import { Icon, Ring, Section, TaskItem } from '../components';
import { useNow } from '../hooks';
import { PageHeader } from '../Layout';

export function Agenda({ tasks, courses, log, mode, courseStyle }: { tasks: Task[]; courses: Course[]; log: Record<string, number>; mode: ThemeMode; courseStyle?: Settings['courseStyle'] }) {
  const now = useNow(60_000);
  const [draft, setDraft] = useState('');
  const [course, setCourse] = useState('');
  const prog = todayProgress(tasks, now);
  const { overdue, today, upcoming, done } = taskSections(tasks, now);
  const today0 = startOfDay(now);

  const add = async () => {
    const raw = draft.trim();
    if (!raw) return;
    const p = parseQuickDue(raw, now);
    const c = courses.find((x) => x.key === course);
    await addPersonalTask({ title: p.title || raw, dueAt: p.dueAt ?? today0 + DAY_MS - 60_000, courseKey: c?.key, courseName: c?.name });
    setDraft('');
  };

  const rows = (items: Task[]) => (
    <ul class="task-rows">{items.map((t) => <TaskItem key={t.id} task={t} now={now} mode={mode} courseStyle={courseStyle} />)}</ul>
  );
  const dayName = (day: number | null) =>
    day === null ? 'No date' : day === today0 + DAY_MS ? 'Tomorrow' : new Date(day).toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });

  return (
    <div class="mx-auto max-w-[680px]">
      <PageHeader title="Agenda" description="LMS due dates and your own tasks in one list. Checking things off here never changes anything in your LMS." />

      <section class="mb-6 flex items-center gap-4 px-1.5">
        <Ring ratio={prog.ratio} size={48} stroke={4} label={`${prog.done} of ${prog.total} done today`} />
        <div>
          <div class="text-base font-semibold tabular-nums">{prog.total ? `${prog.done} of ${prog.total} done today` : 'Nothing due today'}</div>
          <div class="text-xs text-bk-muted tabular-nums">{currentStreak(log, now)}-day streak · best {bestStreak(log)}</div>
        </div>
      </section>

      <form class="mb-6 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void add(); }}>
        <label class="quick min-w-[240px] flex-1">
          <Icon name="plus" />
          <input placeholder="New To-Do… (try “Lab writeup thu”)" aria-label="New task" value={draft} maxLength={300}
            onInput={(e) => setDraft((e.target as HTMLInputElement).value)} />
        </label>
        <select class="select w-48" aria-label="Course" value={course} onChange={(e) => setCourse((e.target as HTMLSelectElement).value)}>
          <option value="">No course</option>
          {courses.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
        </select>
        {draft.trim() ? <button type="submit" class="btn">Add task</button> : null}
      </form>

      <div class="flex flex-col gap-6">
        {overdue.length ? <Section title="Overdue" count={overdue.length} fold danger>{rows(overdue)}</Section> : null}
        <Section title="Today" count={today.length}>
          {today.length ? rows(today) : <p class="px-1.5 py-3 text-bk-muted">Nothing due today. Open your LMS dashboard to sync due dates, or add a to-do above.</p>}
        </Section>
        {upcoming.length ? (
          <Section title="Upcoming" count={upcoming.length} fold>
            {groupByDay(upcoming).map((g) => (
              <div key={g.day ?? 'none'}>
                <h3 class="day-head">{dayName(g.day)}</h3>
                {rows(g.tasks)}
              </div>
            ))}
          </Section>
        ) : null}
        {done.length ? <Section title="Logbook" count={done.length} fold closed>{rows(done)}</Section> : null}
      </div>
    </div>
  );
}
