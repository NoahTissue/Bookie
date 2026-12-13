import { lazy, Suspense } from 'preact/compat';
import { completionLogItem, lmsTaskStateItem, personalTasksItem, snapshotsItem } from '../../core/storage';
import { mergeTasks, visibleTasks } from '../../features/todo/aggregate';
import { pageCommands } from '../commands';
import { useAppliedTheme, useCustomThemes, useItem, useSettings } from '../hooks';
import { Layout, useHashRoute, type NavItem } from '../Layout';
import { Agenda } from './Agenda';
import { Week } from './Week';

// Heavier, optional sections load on first visit.
const Grades = lazy(() => import('./Grades').then((m) => ({ default: m.Grades })));
const Notes = lazy(() => import('./Notes').then((m) => ({ default: m.Notes })));
const Focus = lazy(() => import('./Focus').then((m) => ({ default: m.Focus })));
const Sample = lazy(() => import('./Sample').then((m) => ({ default: m.Sample })));

const ROUTES = ['agenda', 'week', 'grades', 'notes', 'focus', 'sample'] as const;
type Route = (typeof ROUTES)[number];
const NAV: NavItem<Route>[] = [
  { id: 'agenda', label: 'Agenda', icon: 'list-todo' },
  { id: 'week', label: 'Week planner', icon: 'calendar' },
  { id: 'grades', label: 'Grades & GPA', icon: 'graduation-cap' },
  { id: 'notes', label: 'Notes & cards', icon: 'notebook-pen' },
  { id: 'focus', label: 'Focus', icon: 'timer' },
  { id: 'sample', label: 'Sample planner', icon: 'calendar' },
];

export function PlannerApp() {
  const settings = useSettings();
  const custom = useCustomThemes();
  const { mode } = useAppliedTheme(settings, custom);
  const [route, setRoute] = useHashRoute(ROUTES, 'agenda');
  const snaps = useItem(snapshotsItem);
  const personal = useItem(personalTasksItem);
  const state = useItem(lmsTaskStateItem);
  const log = useItem(completionLogItem);
  if (!settings) return null;
  const tasks = visibleTasks(mergeTasks(Object.values(snaps ?? {}), personal ?? [], state ?? {}), settings.showEvents);
  const courses = Object.values(snaps ?? {}).flatMap((s) => s.courses);

  return (
    <Layout title="Planner" nav={NAV} route={route} onRoute={setRoute} dark={mode === 'dark'} commands={pageCommands} wide={route === 'week' || route === 'sample'}>
      <Suspense fallback={<p class="text-bk-muted">Loading…</p>}>
        {route === 'agenda' && <Agenda tasks={tasks} courses={courses} log={log ?? {}} mode={mode} courseStyle={settings.courseStyle} />}
        {route === 'week' && <Week tasks={tasks} mode={mode} courseStyle={settings.courseStyle} />}
        {route === 'grades' && <Grades courses={courses} settings={settings} />}
        {route === 'notes' && <Notes courses={courses} />}
        {route === 'focus' && <Focus settings={settings} />}
        {route === 'sample' && <Sample mode={mode} settings={settings} />}
      </Suspense>
    </Layout>
  );
}
