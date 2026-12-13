import { useState } from 'preact/hooks';
import { mapCourses, mapPlannerItems } from '../../adapters/canvas';
import { coursesJson, plannerJson } from '../../adapters/fixtures/canvas';
import type { Settings } from '../../core/storage';
import { addDays, dateKey, startOfWeek } from '../../core/util';
import type { ThemeMode } from '../../features/themes/types';
import { Grades } from './Grades';
import { Week } from './Week';

function sampleData(now: number) {
  const origin = 'https://sample.invalid';
  const courses = mapCourses(coursesJson, origin);
  const history = courses.find((course) => course.id === '103');
  if (history) history.scorePercent = 76.5;
  const tasks = mapPlannerItems(plannerJson, origin, courses)
    .filter((task) => !task.lmsComplete)
    .map((task, i) => ({ ...task, url: undefined, dueAt: addDays(startOfWeek(now), i + 3) + 16 * 3_600_000 }));
  const blocks = tasks.map((task, i) => ({
    id: `sample-${i}`, date: dateKey(addDays(startOfWeek(now), i + 1)), start: '14:00',
    minutes: 60, title: task.title, taskId: task.id,
  }));
  return { courses, tasks, blocks };
}

export function Sample({ mode, settings }: { mode: ThemeMode; settings: Settings }) {
  const [{ courses, tasks, blocks }] = useState(() => sampleData(Date.now()));
  const [showGrades, setShowGrades] = useState(false);
  return (
    <>
      <div class="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-card border border-bk-border bg-bk-surface p-3">
        <p class="text-sm"><strong>Sample planner</strong> · Try Bookie with fictional courses. Edits reset when you leave.</p>
        <div class="flex gap-2" aria-label="Sample views">
          <button type="button" class="btn" data-size="sm" data-variant="outline" aria-pressed={!showGrades} onClick={() => setShowGrades(false)}>Sample week</button>
          <button type="button" class="btn" data-size="sm" data-variant="outline" aria-pressed={showGrades} onClick={() => setShowGrades(true)}>Sample grades</button>
        </div>
      </div>
      <div hidden={showGrades}><Week tasks={tasks} mode={mode} sampleBlocks={blocks} /></div>
      <div hidden={!showGrades}><Grades courses={courses} settings={settings} sample /></div>
    </>
  );
}
