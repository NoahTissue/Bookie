import { describe, expect, it } from 'vitest';
import { popupChecklist, quickAddTask } from '../src/entrypoints/popup/model';
import { mergeSettings } from '../src/core/storage';
import type { Course, Task } from '../src/core/types';
import { courseFromHash, whatIfHash } from '../src/pages/whatif-link';

const now = new Date(2026, 11, 12, 10).getTime(); // a Saturday
const course: Course = { key: 'https://school.instructure.com|101', id: '101', origin: 'https://school.instructure.com', platform: 'canvas', name: 'BIO 201', url: 'x' };
const due = (d: number) => new Date(2026, 11, d, 23, 59).getTime();
const task = (id: string, dueAt?: number): Task => ({ id, source: 'personal', title: id, dueAt, done: false, subtasks: [] });

describe('popup quick add', () => {
  const form = { title: 'Read chapter 5', date: '', courseKey: '' };

  it('ignores an empty title', () => {
    expect(quickAddTask({ ...form, title: '   ' }, [course], now)).toBeNull();
  });

  it('leaves the due date empty unless one is given', () => {
    expect(quickAddTask(form, [course], now)).toEqual({ title: 'Read chapter 5', dueAt: undefined, courseKey: undefined, courseName: undefined });
  });

  it('takes the picked date over words in the title, and keeps the words', () => {
    const t = quickAddTask({ ...form, title: 'Review fri', date: '2026-12-20', courseKey: course.key }, [course], now)!;
    expect(t).toEqual({ title: 'Review fri', dueAt: due(20), courseKey: course.key, courseName: 'BIO 201' });
  });

  it('reads a trailing day when no date is picked', () => {
    expect(quickAddTask({ ...form, title: 'Review tomorrow' }, [], now)).toMatchObject({ title: 'Review', dueAt: due(13) });
  });
});

describe('popup checklist', () => {
  const tasks = [task('today', due(12)), ...[13, 14, 15, 16, 17].map((d) => task(`d${d}`, due(d))), task('someday')];

  it('shows today and the next few', () => {
    const { today, later } = popupChecklist(tasks, now);
    expect(today.map((t) => t.id)).toEqual(['today']);
    expect(later.map((t) => t.id)).toEqual(['d13', 'd14', 'd15', 'd16']);
  });

  it('always lists the task just added, even one with no date', () => {
    expect(popupChecklist(tasks, now, 'someday').later.map((t) => t.id)).toContain('someday');
    expect(popupChecklist(tasks, now, 'd13').later).toHaveLength(4);
  });
});

describe('what-if link', () => {
  it('round-trips a course key through the planner address', () => {
    expect(courseFromHash('#' + whatIfHash(course.key))).toBe(course.key);
    expect(whatIfHash(course.key).split('/')).toHaveLength(2);
    expect(courseFromHash('#grades')).toBeNull();
    expect(courseFromHash('#grades/%')).toBeNull();
  });
});

describe('stored settings', () => {
  it('keeps a user’s polish choices across upgrades', () => {
    expect(mergeSettings({ hideNativeTodo: true, modernCards: false })).toMatchObject({ hideNativeTodo: true, modernCards: false, compactNav: false, showEvents: true });
  });

  it('keeps the Bookie button hidden for users who already turned it off', () => {
    const merged = mergeSettings({ showSidebarLauncher: false, launcherStyle: 'icon', launcherSize: 'compact' });
    expect(merged).toMatchObject({ launcherVisibility: 'hidden' });
    expect(merged).not.toHaveProperty('launcherStyle');
    expect(mergeSettings({ showSidebarLauncher: false, launcherVisibility: 'hover' }).launcherVisibility).toBe('hover');
  });

  it('keeps a valid app icon choice and falls back to Halftone', () => {
    expect(mergeSettings({ appIcon: 'peek' }).appIcon).toBe('peek');
    expect(mergeSettings({}).appIcon).toBe('halftone');
    expect(mergeSettings({ appIcon: 'old-book' as never }).appIcon).toBe('halftone');
  });
});
