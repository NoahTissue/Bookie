import { describe, expect, it, vi } from 'vitest';
import {
  canvasAdapter,
  mapAssignmentGroups,
  mapCourses,
  mapPlannerItems,
  mapTodo,
  mergeLmsTasks,
} from '../src/adapters/canvas';
import * as fx from '../src/adapters/fixtures/canvas';
import { getJson, nextLink, parseLmsJson } from '../src/adapters/http';
import { coursePercent } from '../src/features/grades/whatif';

const O = fx.ORIGIN;

describe('Canvas mappers', () => {
  const courses = mapCourses(fx.coursesJson, O);

  it('maps active courses with scores and letters, skipping restricted stubs', () => {
    expect(courses.map((c) => c.id)).toEqual(['101', '102', '103']);
    expect(courses[0]).toMatchObject({ key: `${O}|101`, name: 'BIO 201: Cell Biology', scorePercent: 88.42, letter: 'B+', url: `${O}/courses/101` });
    expect(courses[1]!.letter).toBe('A'); // derived from 93.1 when Canvas sends no letter
    expect(courses[2]!.scorePercent).toBeNull();
  });

  it('maps planner items: skips announcements, reads completion, resolves URLs', () => {
    const tasks = mapPlannerItems(fx.plannerJson, O, courses);
    expect(tasks.map((t) => t.id)).toEqual([
      `${O}|assignment:5001`,
      `${O}|quiz:7001`,
      `${O}|discussion_topic:8101`,
      `${O}|planner_note:31`,
    ]);
    const [lab, quiz, disc, note] = tasks;
    expect(lab).toMatchObject({ url: `${O}/courses/101/assignments/5001`, courseName: 'BIO 201: Cell Biology', lmsComplete: false, pointsPossible: 20 });
    expect(lab!.dueAt).toBe(Date.parse('2026-12-14T06:59:00Z'));
    expect(quiz!.lmsComplete).toBe(true); // submitted
    expect(disc!.lmsComplete).toBe(true); // marked complete in planner
    expect(note!.url).toBeUndefined();
  });

  it('maps to-do, ignoring teacher grading items and stripping #submit', () => {
    const tasks = mapTodo(fx.todoJson, O, courses);
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ id: `${O}|assignment:5002`, title: 'Problem set 7', url: `${O}/courses/102/assignments/5002`, courseKey: `${O}|102` });
  });

  it('merges planner and to-do without duplicates', () => {
    const merged = mergeLmsTasks(mapPlannerItems(fx.plannerJson, O, courses), mapTodo(fx.todoJson, O, courses));
    const ids = merged.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toContain(`${O}|assignment:5002`);
    expect(ids.filter((i) => i.endsWith('assignment:5001'))).toHaveLength(1);
  });

  it('maps assignment groups to weighted categories', () => {
    const g = mapAssignmentGroups(fx.assignmentGroups101, `${O}|101`, true);
    expect(g.weighted).toBe(true);
    expect(g.categories.map((c) => [c.name, c.weight, c.items.length])).toEqual([
      ['Labs', 30, 4],
      ['Quizzes', 20, 3], // practice quiz omitted from final grade
      ['Midterm', 20, 1],
      ['Final exam', 30, 1],
    ]);
    const quiz7 = g.categories[1]!.items.find((i) => i.id === '23')!;
    expect(quiz7.excluded).toBe(true);
    expect(coursePercent(g)).toBeCloseTo(6155 / 70, 6);
  });
});

describe('read-only HTTP', () => {
  it('strips the while(1); guard', () => {
    expect(parseLmsJson('while(1);[{"id":1}]')).toEqual([{ id: 1 }]);
  });

  it('parses Link headers', () => {
    const h = '<https://s.instructure.com/api/v1/x?page=2>; rel="next", <https://s.instructure.com/api/v1/x?page=9>; rel="last"';
    expect(nextLink(h)).toBe('https://s.instructure.com/api/v1/x?page=2');
    expect(nextLink(null)).toBeNull();
  });

  it('only issues same-origin GETs with credentials, and follows pagination', async () => {
    const calls: [string, RequestInit][] = [];
    const fetchImpl = vi.fn(async (url: string, init: RequestInit) => {
      calls.push([url, init]);
      const page2 = url.includes('page=2');
      return new Response(JSON.stringify(page2 ? [{ id: 2 }] : [{ id: 1 }]), {
        headers: page2 ? {} : { Link: `<${O}/api/v1/x?page=2>; rel="next"` },
      });
    }) as unknown as typeof fetch;
    const out = await getJson(O, '/api/v1/x', { fetchImpl, maxPages: 5 });
    expect(out).toEqual([{ id: 1 }, { id: 2 }]);
    expect(calls.every(([, i]) => i.method === 'GET' && i.mode === 'same-origin' && i.credentials === 'same-origin' && i.redirect === 'error' && !('body' in i))).toBe(true);
  });

  it('refuses to follow pagination off-origin', async () => {
    const fetchImpl = (async () =>
      new Response('[1]', { headers: { Link: '<https://evil.example/steal>; rel="next"' } })) as unknown as typeof fetch;
    await expect(getJson(O, '/api/v1/x', { fetchImpl, maxPages: 3 })).rejects.toThrow();
  });
});

describe('Canvas adapter', () => {
  function mockFetch(routes: Record<string, unknown>, fail: string[] = []) {
    return vi.fn(async (url: string) => {
      const u = new URL(url);
      if (fail.some((f) => u.pathname.includes(f))) return new Response('{"errors":[]}', { status: 401 });
      const key = Object.keys(routes).find((k) => u.pathname === k);
      if (!key) return new Response('[]');
      return new Response('while(1);' + JSON.stringify(routes[key]));
    });
  }

  it('loads courses, falls back to enrollments for hidden totals, and merges tasks', async () => {
    const f = mockFetch({
      '/api/v1/users/self/courses': fx.coursesJson,
      '/api/v1/courses/103/enrollments': fx.enrollments103,
      '/api/v1/planner/items': fx.plannerJson,
      '/api/v1/users/self/todo': fx.todoJson,
    });
    vi.stubGlobal('fetch', f);
    const data = await canvasAdapter.load({ origin: O, root: document, now: Date.parse('2026-12-12T12:00:00Z') });
    vi.unstubAllGlobals();
    expect(data.courses.find((c) => c.id === '103')).toMatchObject({ scorePercent: 76.5, letter: 'C' });
    expect(data.tasks.length).toBe(5);
    for (const [, init] of f.mock.calls as unknown as [string, RequestInit][]) expect(init.method).toBe('GET');
  });

  it('falls back to the DOM when the API is unavailable', async () => {
    document.body.innerHTML = fx.dashboardHtml;
    vi.stubGlobal('fetch', mockFetch({}, ['/api/v1/users/self/courses']));
    const data = await canvasAdapter.load({ origin: O, root: document, now: Date.parse('2026-12-12T12:00:00Z') });
    vi.unstubAllGlobals();
    expect(data.courses.map((c) => c.name)).toEqual(['BIO 201: Cell Biology', 'MATH 221: Calculus II']);
    expect(data.tasks[0]).toMatchObject({ title: 'Problem set 7' });
    expect(new Date(data.tasks[0]!.dueAt!).getDate()).toBe(15);
  });

  it('finds dashboard cards for badges', () => {
    document.body.innerHTML = fx.dashboardHtml;
    const cards = canvasAdapter.findCourseCards!(document);
    expect(cards.map((c) => c.courseId)).toEqual(['101', '102']);
    expect(cards[0]!.titleEl?.textContent).toBe('BIO 201: Cell Biology');
    expect(cards[0]!.heroEl).not.toBeNull();
  });
});
