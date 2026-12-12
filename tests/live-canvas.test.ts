// @vitest-environment happy-dom
// Problems seen on a real university Canvas: repeated events, long course names,
// ungraded courses, photo cards and the right-hand column.
import { describe, expect, it } from 'vitest';
import { canvasAdapter, mapPlannerItems } from '../src/adapters/canvas';
import { coursesJson, dashboardHtml, ORIGIN, plannerJson } from '../src/adapters/fixtures/canvas';
import { DEFAULT_SETTINGS } from '../src/core/storage';
import type { Course, Task } from '../src/core/types';
import { courseLabel } from '../src/core/util';
import { averagePercent, courseStandings } from '../src/features/grades/gpa';
import { buildPolishCss } from '../src/features/themes/css';
import type { ThemeEngine } from '../src/features/themes/engine';
import { DEFAULT_LIGHT } from '../src/features/themes/presets';
import { dedupeLmsTasks, isOverdue, mergeTasks, visibleTasks } from '../src/features/todo/aggregate';
import { clearCardDecorations, decorateCards } from '../src/ui/card-badges';

const at = (h: number, d = 14) => new Date(2026, 11, d, h).getTime();
const task = (id: string, patch: Partial<Task> = {}): Task => ({
  id: `${ORIGIN}|${id}`, source: 'lms', title: 'GatorEvals', dueAt: at(9), courseKey: 'c1', itemType: 'event', done: false, subtasks: [], ...patch,
});
const snap = (tasks: Task[]) => ({ origin: ORIGIN, platform: 'canvas' as const, fetchedAt: 1, courses: [], tasks });

describe('repeated planner entries', () => {
  it('collapses a section’s copies of one event, even at different times of the day', () => {
    const list = [task('calendar_event:1'), task('calendar_event:2', { title: ' gatorevals ' }), task('calendar_event:3', { dueAt: at(17) })];
    expect(mergeTasks([snap(list)], [], {})).toHaveLength(1);
  });

  it('keeps different days, courses, types and assignment times apart', () => {
    const list = [
      task('calendar_event:1'),
      task('calendar_event:2', { dueAt: at(9, 15) }),
      task('calendar_event:3', { courseKey: 'c2' }),
      task('assignment:4', { itemType: 'assignment' }),
      task('assignment:5', { itemType: 'assignment', dueAt: at(17) }),
    ];
    expect(dedupeLmsTasks(list)).toHaveLength(5);
  });

  it('leaves undated items alone, since there is no date to match on', () => {
    const list = ['assignment:8', 'assignment:9'].map((id) => task(id, { title: 'Participation', itemType: 'assignment', dueAt: undefined }));
    expect(dedupeLmsTasks(list)).toHaveLength(2);
  });

  it('keeps the check mark whichever copy was ticked, and any copy’s submission', () => {
    const list = [task('calendar_event:1'), task('calendar_event:2', { lmsComplete: true })];
    const ticked = mergeTasks([snap(list)], [], { [list[1]!.id]: { done: true, doneAt: 5 } });
    expect(ticked).toMatchObject([{ id: list[1]!.id, done: true }]);
    expect(mergeTasks([snap(list)], [], {})[0]!.done).toBe(true);
  });

  it('never merges personal tasks', () => {
    const mine = task('p', { source: 'personal', itemType: undefined });
    expect(mergeTasks([], [mine, { ...mine, id: 'p2' }], {})).toHaveLength(2);
  });
});

describe('events and assignments', () => {
  it('tags Canvas calendar events', () => {
    const tasks = mapPlannerItems([...plannerJson, { plannable_id: 77, plannable_type: 'calendar_event', plannable: { title: 'Review session' }, plannable_date: '2026-12-14T15:00:00Z' }], ORIGIN, []);
    expect(tasks.filter((t) => t.itemType === 'event').map((t) => t.title)).toEqual(['Review session']);
    expect(tasks.filter((t) => t.itemType === 'assignment').length).toBe(tasks.length - 1);
  });

  it('can be filtered out, and are never "overdue"', () => {
    const list = [task('calendar_event:1'), task('assignment:2', { itemType: 'assignment' })];
    expect(visibleTasks(list, false).map((t) => t.itemType)).toEqual(['assignment']);
    expect(isOverdue(list[0]!, at(12, 20))).toBe(false);
    expect(isOverdue(list[1]!, at(12, 20))).toBe(true);
    expect(DEFAULT_SETTINGS.showEvents).toBe(true);
  });
});

describe('course chips', () => {
  it.each([
    ['Fall 2026 PHY2048 - Physics with Calculus 1', 'PHY2048'],
    ['COP3530 Data Structures and Algorithms (Fall 2026)', 'COP3530'],
    ['FALL 2026 PHY2048L Physics Lab', 'PHY2048L'],
    ['BIO 201: Cell Biology', 'BIO 201'],
    ['Spring 2026 - Orientation', 'Orientation'],
    ['World History', 'World History'],
  ])('%s → %s', (name, label) => expect(courseLabel(name)).toBe(label));

  it('cuts long names between words', () => {
    expect(courseLabel('Introduction to Academic Integrity and Student Life')).toBe('Introduction to…');
  });
});

describe('ungraded courses', () => {
  const course = (key: string, pct: number | null): Course => ({ key, id: key, origin: ORIGIN, platform: 'canvas', name: key, url: ORIGIN, scorePercent: pct });

  it('are set apart and left out of the averages', () => {
    const courses = [course('a', 90), course('b', 80), course('orientation', null)];
    const s = courseStandings(courses, {});
    expect(s.map((x) => x.graded)).toEqual([true, true, false]);
    expect(averagePercent(courses)).toBe(85);
    expect(averagePercent([courses[2]!])).toBeNull();
  });
});

describe('dashboard layout', () => {
  it('drops the whole right column on the dashboard only', () => {
    const css = buildPolishCss('canvas', { modernCards: false, hideNativeTodo: true, compactNav: false }, false);
    const wrapperRule = css.split('\n').find((l) => l.includes('#right-side-wrapper'))!.split('{')[0]!;
    const hidden = (html: string) => {
      document.body.innerHTML = html + '<div id="right-side-wrapper"></div>';
      return document.querySelector('#right-side-wrapper')!.matches(wrapperRule);
    };
    expect(hidden('<div id="DashboardCard_Container"></div>')).toBe(true);
    expect(hidden('<div id="grades_summary"></div>')).toBe(false);
  });

  it('leaves course photos untinted', () => {
    const engine = { current: { theme: { ...DEFAULT_LIGHT, cardGradients: [['#000000', '#111111']] }, mode: 'light' }, tokenCss: () => '' } as unknown as ThemeEngine;
    const course: Course = { key: `${ORIGIN}|101`, id: '101', origin: ORIGIN, platform: 'canvas', name: coursesJson[0]!.name!, url: ORIGIN };
    document.body.innerHTML = dashboardHtml;
    const [photo, plain] = [...document.querySelectorAll<HTMLElement>('.ic-DashboardCard__header_hero')];
    photo!.outerHTML = `<div class="ic-DashboardCard__header_image" style="background-image:url(x.jpg)">${photo!.outerHTML}</div>`;
    const hero = document.querySelector<HTMLElement>('.ic-DashboardCard__header_hero')!;
    decorateCards(canvasAdapter, [course], { ...DEFAULT_SETTINGS, courseStyle: { [course.key]: { color: '2' } } }, engine);
    expect(hero.style.backgroundImage).toBe('');
    expect(plain!.style.backgroundImage).toContain('gradient');
    clearCardDecorations();
  });
});
