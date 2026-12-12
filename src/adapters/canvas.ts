import type { Course, CourseGrades, GradeCategory, Task } from '../core/types';
import { DAY_MS } from '../core/util';
import { letterFor } from '../features/grades/gpa';
import { absolute, scrapeCourseLinks, scrapeDueItems, text } from './dom';
import { getJson, type GetOptions } from './http';
import type { AdapterContext, AdapterData, CourseCardRef, LmsAdapter } from './types';

// ----------------------------------------------------------------- Canvas API shapes (subset)

export interface CanvasEnrollment {
  type?: string;
  role?: string;
  enrollment_state?: string;
  computed_current_score?: number | null;
  computed_current_grade?: string | null;
  grades?: { current_score?: number | null; current_grade?: string | null };
}

export interface CanvasCourse {
  id: number | string;
  name?: string;
  course_code?: string;
  access_restricted_by_date?: boolean;
  apply_assignment_group_weights?: boolean;
  enrollments?: CanvasEnrollment[];
  term?: { name?: string };
}

export interface CanvasPlannerItem {
  course_id?: number | string;
  context_name?: string;
  plannable_id: number | string;
  plannable_type: string;
  plannable_date?: string;
  plannable?: { id?: number | string; title?: string; due_at?: string | null; todo_date?: string | null; points_possible?: number | null };
  html_url?: string;
  submissions?: false | { submitted?: boolean; excused?: boolean; graded?: boolean; missing?: boolean };
  planner_override?: { marked_complete?: boolean } | null;
}

export interface CanvasTodoItem {
  type: string;
  course_id?: number | string;
  context_name?: string;
  html_url?: string;
  assignment?: { id: number | string; name?: string; due_at?: string | null; points_possible?: number | null; html_url?: string; course_id?: number | string };
  quiz?: { id: number | string; title?: string; due_at?: string | null; points_possible?: number | null; html_url?: string };
}

export interface CanvasAssignmentGroup {
  id: number | string;
  name: string;
  group_weight?: number | null;
  rules?: { drop_lowest?: number; drop_highest?: number; never_drop?: (number | string)[] };
  assignments?: {
    id: number | string;
    name: string;
    points_possible?: number | null;
    omit_from_final_grade?: boolean;
    submission?: { score?: number | null; excused?: boolean; workflow_state?: string } | null;
  }[];
}

// ----------------------------------------------------------------- pure mappers (unit tested)

function studentEnrollment(c: CanvasCourse): CanvasEnrollment | undefined {
  return c.enrollments?.find((e) => (e.type ?? e.role ?? '').toLowerCase().includes('student')) ?? c.enrollments?.[0];
}

export function mapCourses(json: CanvasCourse[], origin: string): Course[] {
  return json
    .filter((c) => !c.access_restricted_by_date && c.name)
    .map((c) => {
      const e = studentEnrollment(c);
      const score = e?.computed_current_score ?? e?.grades?.current_score ?? null;
      const letter = e?.computed_current_grade ?? e?.grades?.current_grade ?? letterFor(score);
      const id = String(c.id);
      return {
        key: `${origin}|${id}`,
        id,
        origin,
        platform: 'canvas' as const,
        name: c.name!,
        code: c.course_code,
        url: `${origin}/courses/${id}`,
        scorePercent: typeof score === 'number' ? score : null,
        letter: letter ?? null,
      };
    });
}

const SKIP_PLANNER = new Set(['announcement']);

function courseLookup(courses: Course[]) {
  const byId = new Map(courses.map((c) => [c.id, c]));
  return (id: number | string | undefined, fallbackName?: string) => {
    const c = id !== undefined ? byId.get(String(id)) : undefined;
    return { courseKey: c?.key, courseName: c?.name ?? fallbackName };
  };
}

function parseTime(s: string | null | undefined): number | undefined {
  if (!s) return undefined;
  const t = Date.parse(s);
  return Number.isNaN(t) ? undefined : t;
}

export function mapPlannerItems(json: CanvasPlannerItem[], origin: string, courses: Course[]): Task[] {
  const course = courseLookup(courses);
  const out: Task[] = [];
  for (const p of json) {
    if (SKIP_PLANNER.has(p.plannable_type)) continue;
    const pl = p.plannable ?? {};
    const subs = p.submissions || undefined;
    const lmsComplete = !!(p.planner_override?.marked_complete || subs?.submitted || subs?.excused || subs?.graded);
    out.push({
      id: `${origin}|${p.plannable_type}:${p.plannable_id}`,
      source: 'lms',
      title: pl.title ?? 'Untitled',
      dueAt: parseTime(pl.due_at ?? pl.todo_date ?? p.plannable_date),
      url: p.html_url ? absolute(p.html_url, origin) : undefined,
      ...course(p.course_id, p.context_name),
      done: false,
      lmsComplete,
      pointsPossible: pl.points_possible ?? undefined,
      itemType: p.plannable_type === 'calendar_event' ? 'event' : 'assignment',
      subtasks: [],
    });
  }
  return out;
}

export function mapTodo(json: CanvasTodoItem[], origin: string, courses: Course[]): Task[] {
  const course = courseLookup(courses);
  const out: Task[] = [];
  for (const t of json) {
    if (t.type !== 'submitting') continue; // "grading" items are for teachers
    const a = t.assignment;
    const q = t.quiz;
    const id = a ? `assignment:${a.id}` : q ? `quiz:${q.id}` : null;
    if (!id) continue;
    out.push({
      id: `${origin}|${id}`,
      source: 'lms',
      title: a?.name ?? q?.title ?? 'Untitled',
      dueAt: parseTime(a?.due_at ?? q?.due_at),
      url: absolute((a?.html_url ?? q?.html_url ?? t.html_url ?? '').replace(/#submit$/, ''), origin),
      ...course(t.course_id ?? a?.course_id, t.context_name),
      done: false,
      lmsComplete: false,
      pointsPossible: a?.points_possible ?? q?.points_possible ?? undefined,
      itemType: 'assignment',
      subtasks: [],
    });
  }
  return out;
}

/** Planner and to-do overlap. Planner wins (it knows completion), to-do fills gaps. */
export function mergeLmsTasks(...lists: Task[][]): Task[] {
  const map = new Map<string, Task>();
  for (const list of lists) {
    for (const t of list) {
      const prev = map.get(t.id);
      if (!prev) map.set(t.id, t);
      else
        map.set(t.id, {
          ...t,
          ...prev,
          dueAt: prev.dueAt ?? t.dueAt,
          url: prev.url ?? t.url,
          courseKey: prev.courseKey ?? t.courseKey,
          courseName: prev.courseName ?? t.courseName,
          lmsComplete: prev.lmsComplete || t.lmsComplete,
        });
    }
  }
  return [...map.values()];
}

export function mapAssignmentGroups(groups: CanvasAssignmentGroup[], courseKey: string, weighted: boolean): CourseGrades {
  const categories: GradeCategory[] = groups.map((g) => ({
    id: String(g.id),
    name: g.name,
    weight: g.group_weight ?? 0,
    dropLowest: g.rules?.drop_lowest ?? 0,
    dropHighest: g.rules?.drop_highest ?? 0,
    neverDrop: (g.rules?.never_drop ?? []).map(String),
    items: (g.assignments ?? [])
      .filter((a) => !a.omit_from_final_grade)
      .map((a) => {
        const sub = a.submission;
        const graded = sub && typeof sub.score === 'number' && sub.workflow_state !== 'pending_review';
        return {
          id: String(a.id),
          name: a.name,
          pointsPossible: a.points_possible ?? 0,
          score: graded ? sub!.score! : null,
          excluded: !!sub?.excused,
        };
      }),
  }));
  return { courseKey, weighted, categories };
}

// ----------------------------------------------------------------- adapter

const isCanvasCourseHref = /\/courses\/(\d+)(?:[/?#]|$)/;
/** A course's own link, not an assignment or page inside it (whose title isn't the course's). */
const isCanvasCourseRoot = /\/courses\/(\d+)\/?(?:[?#]|$)/;

function dashboardCards(root: ParentNode): CourseCardRef[] {
  const out: CourseCardRef[] = [];
  for (const card of root.querySelectorAll<HTMLElement>('.ic-DashboardCard')) {
    const link = card.querySelector<HTMLAnchorElement>('a.ic-DashboardCard__link, a[href*="/courses/"]');
    const m = isCanvasCourseHref.exec(link?.getAttribute('href') ?? '');
    if (!m) continue;
    const hero = card.querySelector<HTMLElement>('.ic-DashboardCard__header_hero');
    out.push({
      courseId: m[1]!,
      card,
      badgeAnchor: card.querySelector<HTMLElement>('.ic-DashboardCard__header') ?? card,
      titleEl: card.querySelector<HTMLElement>('.ic-DashboardCard__header-title span, .ic-DashboardCard__header-title'),
      heroEl: hero,
    });
  }
  return out;
}

function domFallback(ctx: AdapterContext): AdapterData {
  const courses = scrapeCourseLinks(ctx.root, isCanvasCourseRoot, ctx.origin, 'canvas');
  // Prefer the human card titles when the dashboard is rendered.
  for (const c of dashboardCards(ctx.root)) {
    const known = courses.find((x) => x.id === c.courseId);
    const name = text(c.titleEl);
    if (known && name) known.name = name;
  }
  const tasks = scrapeDueItems(ctx.root, {
    origin: ctx.origin,
    itemSelector: '#right-side .to-do-list li, #right-side .coming_up li, .todo-list li, .planner-item',
    dateSelector: '.todo-details__context + *, .event-details, time, .date',
    now: ctx.now,
    idPrefix: 'dom',
  });
  return { courses, tasks };
}

export const canvasAdapter: LmsAdapter = {
  platform: 'canvas',
  label: 'Canvas',
  capabilities: { grades: true, lmsTasks: true },
  cardContainerSelector: '#DashboardCard_Container, .ic-DashboardCard__box',

  async load(ctx) {
    const opts: GetOptions = { signal: ctx.signal, maxPages: 3 };
    let courses: Course[];
    try {
      const raw = await getJson<CanvasCourse[]>(
        ctx.origin,
        '/api/v1/users/self/courses?enrollment_state=active&include[]=total_scores&include[]=term&per_page=50',
        opts,
      );
      courses = mapCourses(raw, ctx.origin);
    } catch {
      return domFallback(ctx);
    }

    // Courses whose list entry has no score: ask the enrollments endpoint (a few at a time).
    const missing = courses.filter((c) => c.scorePercent === null).slice(0, 12);
    await Promise.all(
      missing.map(async (c) => {
        try {
          const enr = await getJson<CanvasEnrollment[]>(
            ctx.origin,
            `/api/v1/courses/${c.id}/enrollments?user_id=self&type[]=StudentEnrollment`,
            { signal: ctx.signal },
          );
          const g = enr[0]?.grades;
          if (typeof g?.current_score === 'number') {
            c.scorePercent = g.current_score;
            c.letter = g.current_grade ?? letterFor(g.current_score);
          }
        } catch {
          /* hidden grades or no permission: leave blank */
        }
      }),
    );

    const start = new Date(ctx.now - 14 * DAY_MS).toISOString();
    const end = new Date(ctx.now + 90 * DAY_MS).toISOString();
    const [planner, todo] = await Promise.all([
      getJson<CanvasPlannerItem[]>(
        ctx.origin,
        `/api/v1/planner/items?start_date=${encodeURIComponent(start)}&end_date=${encodeURIComponent(end)}&per_page=100`,
        opts,
      ).catch(() => [] as CanvasPlannerItem[]),
      getJson<CanvasTodoItem[]>(ctx.origin, '/api/v1/users/self/todo?per_page=100', opts).catch(() => [] as CanvasTodoItem[]),
    ]);
    // An error object in place of a list must not take the courses down with it.
    const list = <T>(v: T[]) => (Array.isArray(v) ? v : []);
    const tasks = mergeLmsTasks(mapPlannerItems(list(planner), ctx.origin, courses), mapTodo(list(todo), ctx.origin, courses));
    return { courses, tasks };
  },

  async loadGrades(ctx, courseId) {
    try {
      const [course, groups] = await Promise.all([
        getJson<CanvasCourse>(ctx.origin, `/api/v1/courses/${courseId}`, { signal: ctx.signal }),
        getJson<CanvasAssignmentGroup[]>(
          ctx.origin,
          `/api/v1/courses/${courseId}/assignment_groups?include[]=assignments&include[]=submission&per_page=50`,
          { signal: ctx.signal, maxPages: 4 },
        ),
      ]);
      return mapAssignmentGroups(groups, `${ctx.origin}|${courseId}`, !!course.apply_assignment_group_weights);
    } catch {
      return null;
    }
  },

  findCourseCards: dashboardCards,
};
