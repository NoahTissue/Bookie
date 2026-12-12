import { creditsItem, pastTermsItem, type Settings } from '../../core/storage';
import type { Course } from '../../core/types';
import { courseLabel, round } from '../../core/util';
import { averagePercent, courseStandings, cumulativeGpa, termGpa } from '../../features/grades/gpa';
import { courseSlot, slotStyle } from '../../features/themes/course-colors';
import type { ThemeMode } from '../../features/themes/types';
import { CourseTag, Empty, openPage } from '../../pages/components';
import { useItem } from '../../pages/hooks';
import { whatIfHash } from '../../pages/whatif-link';

export function GradesTab({ courses, settings, mode }: { courses: Course[]; settings: Settings; mode: ThemeMode }) {
  const credits = useItem(creditsItem) ?? {};
  const past = useItem(pastTermsItem) ?? [];
  if (!courses.length) return <Empty icon="graduation-cap">Open your LMS dashboard and your courses will appear here.</Empty>;

  const standings = courseStandings(courses, credits);
  const graded = standings.filter((s) => s.graded);
  const ungraded = standings.filter((s) => !s.graded);
  const average = averagePercent(graded.map((s) => s.course));
  const stat = (label: string, value: string) => (
    <div>
      <div class="text-xs text-bk-muted">{label}</div>
      <div class="text-[28px] leading-tight font-semibold tracking-[-0.3px] tabular-nums">{value}</div>
    </div>
  );
  const fmt = (n: number | null) => (n === null ? '—' : n.toFixed(2));

  const rows = (list: typeof standings) => (
    <ul class="task-rows">
      {list.map(({ course: c, letter }) => {
        const custom = settings.courseStyle[c.key];
        const name = custom?.nickname || c.name;
        const style = slotStyle(courseSlot(c.key, custom?.color), mode);
        return (
          <li key={c.key} class="flex min-h-12 items-center gap-2 border-b border-bk-border py-2 pl-1.5 last:border-b-0">
            <span class="min-w-0 flex-1">
              <span class="block truncate font-medium" title={c.name}>{name}</span>
              <span class="text-xs text-bk-muted"><CourseTag style={style} label={courseLabel(c.name)} title={c.name} /></span>
            </span>
            <span class="text-right tabular-nums">
              <span class="block font-semibold">{c.scorePercent != null ? `${round(c.scorePercent, 1).toFixed(1)}%` : '—'}</span>
              <span class="block text-[13px] text-bk-muted">{letter ?? ''}</span>
            </span>
            <button type="button" class="btn" data-variant="ghost" data-size="sm" aria-label={`What do I need on the final in ${name}?`} title="What do I need on the final?"
              onClick={() => openPage('planner', whatIfHash(c.key))}>What-if</button>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <section class="card shrink-0 flex-row justify-between gap-3 p-4">
        {stat('This term', fmt(termGpa(graded).gpa))}
        {stat('Cumulative', fmt(cumulativeGpa(past, graded).gpa))}
        {stat('Average', average === null ? '—' : `${average.toFixed(1)}%`)}
      </section>
      {graded.length ? rows(graded) : null}
      {ungraded.length ? (
        <details>
          <summary class="flex min-h-9 cursor-pointer items-center text-[13px] font-semibold text-bk-muted">Ungraded courses ({ungraded.length})</summary>
          {rows(ungraded)}
        </details>
      ) : null}
      <p class="text-[13px] text-bk-muted">GPA is an estimate that assumes 3 credits per course.</p>
      <button type="button" class="btn shrink-0" data-variant="outline" onClick={() => openPage('planner', 'grades')}>Set credits and past terms</button>
    </>
  );
}
