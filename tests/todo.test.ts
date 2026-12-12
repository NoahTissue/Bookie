import { describe, expect, it } from 'vitest';
import type { LmsSnapshot, StudyBlock, Task } from '../src/core/types';
import { filterTasks, groupByDay, mergeTasks, taskSections, todayProgress } from '../src/features/todo/aggregate';
import { googleCalendarUrl, outlookCalendarUrl } from '../src/features/todo/calendar-links';
import { buildIcs, escapeText, foldLine } from '../src/features/todo/ics';
import { blocksForWeek, blockToEvent, nextFreeStart, weekDays } from '../src/features/todo/planner';
import { bestStreak, currentStreak, logCompletion } from '../src/features/todo/streak';

const NOW = new Date(2026, 11, 12, 10, 0).getTime(); // Sat Dec 12 2026, 10:00 local
const at = (d: number, h = 23, m = 59) => new Date(2026, 11, d, h, m).getTime();
const task = (p: Partial<Task> & { id: string }): Task => ({ source: 'lms', title: p.id, done: false, subtasks: [], ...p });

describe('task merging', () => {
  const snapA: LmsSnapshot = {
    origin: 'https://a.instructure.com', platform: 'canvas', fetchedAt: 1, courses: [],
    tasks: [task({ id: 'a|1', dueAt: at(12) }), task({ id: 'a|2', dueAt: at(14), lmsComplete: true }), task({ id: 'a|3', dueAt: at(10) })],
  };
  const snapB: LmsSnapshot = {
    origin: 'https://b.moodlecloud.com', platform: 'moodle', fetchedAt: 2, courses: [],
    tasks: [task({ id: 'b|1', dueAt: at(13) }), task({ id: 'a|1', title: 'newer copy', dueAt: at(12) })],
  };
  const personal = [task({ id: 'p1', source: 'personal', title: 'Read ch. 5' })];

  it('combines LMS snapshots and personal tasks, newest snapshot wins', () => {
    const all = mergeTasks([snapB, snapA], personal, {});
    expect(all.map((t) => t.id).sort()).toEqual(['a|1', 'a|2', 'a|3', 'b|1', 'p1']);
    expect(all.find((t) => t.id === 'a|1')!.title).toBe('newer copy');
  });

  it('treats LMS completion as done unless the user un-checked it', () => {
    expect(mergeTasks([snapA], [], {}).find((t) => t.id === 'a|2')!.done).toBe(true);
    expect(mergeTasks([snapA], [], { 'a|2': { done: false } }).find((t) => t.id === 'a|2')!.done).toBe(false);
  });

  it('keeps local subtasks on LMS items', () => {
    const subs = [{ id: 's', title: 'Outline', done: true }];
    expect(mergeTasks([snapA], [], { 'a|1': { done: false, subtasks: subs } }).find((t) => t.id === 'a|1')!.subtasks).toEqual(subs);
  });

  it('sorts open before done, then by due date, undated last', () => {
    const ids = mergeTasks([snapA, snapB], personal, {}).map((t) => t.id);
    expect(ids).toEqual(['a|3', 'a|1', 'b|1', 'p1', 'a|2']);
  });

  it('filters today / upcoming / overdue / completed', () => {
    const all = mergeTasks([snapA, snapB], personal, { 'b|1': { done: true, doneAt: NOW - 1000 } });
    expect(filterTasks(all, 'today', NOW).map((t) => t.id).sort()).toEqual(['a|1', 'a|3', 'b|1']);
    expect(filterTasks(all, 'overdue', NOW).map((t) => t.id)).toEqual(['a|3']);
    expect(filterTasks(all, 'upcoming', NOW).map((t) => t.id)).toEqual(['p1']);
    expect(filterTasks(all, 'completed', NOW).map((t) => t.id)).toEqual(['b|1', 'a|2']);
  });

  it('groups by day and computes the progress ring with subtasks', () => {
    const tasks = [
      task({ id: '1', dueAt: at(12), done: true }),
      task({ id: '2', dueAt: at(12, 9), subtasks: [{ id: 'x', title: 'x', done: true }, { id: 'y', title: 'y', done: false }] }),
      task({ id: '3', dueAt: at(20) }),
    ];
    expect(groupByDay(tasks).map((g) => g.tasks.length)).toEqual([2, 1]);
    expect(todayProgress(tasks, NOW)).toEqual({ done: 2, total: 3, ratio: 2 / 3 });
  });
});

describe('streak', () => {
  it('counts consecutive days and survives a quiet morning', () => {
    let log: Record<string, number> = {};
    for (const d of [8, 9, 10, 11]) log = logCompletion(log, at(d, 12), 1);
    expect(currentStreak(log, NOW)).toBe(4); // nothing yet today, streak alive from yesterday
    log = logCompletion(log, NOW, 1);
    expect(currentStreak(log, NOW)).toBe(5);
    log = logCompletion(log, NOW, -1);
    expect(log['2026-12-12']).toBeUndefined();
    expect(currentStreak(logCompletion({}, at(5, 12), 1), NOW)).toBe(0);
    expect(bestStreak({ '2026-01-01': 1, '2026-01-02': 2, '2026-01-04': 1, '2026-03-01': 1, '2026-03-02': 1, '2026-03-03': 1 })).toBe(3);
  });
});

describe('ICS export', () => {
  const ev = { uid: 'block-1', title: 'Study: Bio, ch. 5; flashcards', start: Date.UTC(2026, 11, 14, 21, 0), end: Date.UTC(2026, 11, 14, 22, 30), description: 'Line one\nLine two', url: 'https://school.instructure.com/courses/101' };

  it('escapes TEXT values', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
  });

  it('builds a valid VCALENDAR with CRLF line endings and UTC times', () => {
    const ics = buildIcs([ev], Date.UTC(2026, 11, 12, 0, 0));
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
    expect(ics).toContain('DTSTART:20261214T210000Z');
    expect(ics).toContain('DTEND:20261214T223000Z');
    expect(ics).toContain('DTSTAMP:20261212T000000Z');
    expect(ics).toContain('SUMMARY:Study: Bio\\, ch. 5\\; flashcards');
    expect(ics).toContain('DESCRIPTION:Line one\\nLine two');
    expect(ics).toContain('UID:block-1@bookie.local');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });

  it('folds long lines at 75 octets without splitting multibyte characters', () => {
    const long = 'SUMMARY:' + 'é'.repeat(60);
    const folded = foldLine(long);
    const enc = new TextEncoder();
    for (const l of folded.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });

  it('writes all-day events as DATE values', () => {
    const ics = buildIcs([{ ...ev, allDay: true, start: new Date(2026, 11, 14).getTime(), end: new Date(2026, 11, 14).getTime() }]);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261214');
    expect(ics).toContain('DTEND;VALUE=DATE:20261215');
  });

  it('creates Google and Outlook add-event links', () => {
    const g = new URL(googleCalendarUrl(ev));
    expect(g.hostname).toBe('calendar.google.com');
    expect(g.searchParams.get('dates')).toBe('20261214T210000Z/20261214T223000Z');
    expect(g.searchParams.get('text')).toBe(ev.title);
    const o = new URL(outlookCalendarUrl(ev, 'office'));
    expect(o.hostname).toBe('outlook.office.com');
    expect(o.searchParams.get('startdt')).toBe('2026-12-14T21:00:00.000Z');
    expect(o.searchParams.get('subject')).toBe(ev.title);
  });
});

describe('weekly planner', () => {
  it('lays out a Monday-first week and sorts blocks by time', () => {
    const days = weekDays(NOW);
    expect(days[0]).toBe('2026-12-07');
    expect(days[6]).toBe('2026-12-13');
    const blocks: StudyBlock[] = [
      { id: '1', date: '2026-12-08', start: '18:00', minutes: 60, title: 'B' },
      { id: '2', date: '2026-12-08', start: '09:30', minutes: 45, title: 'A' },
      { id: '3', date: '2026-12-20', start: '09:00', minutes: 30, title: 'next week' },
    ];
    const week = blocksForWeek(blocks, NOW);
    expect(week['2026-12-08']!.map((b) => b.title)).toEqual(['A', 'B']);
    expect(Object.values(week).flat()).toHaveLength(2);
    expect(nextFreeStart(week['2026-12-08']!)).toBe('19:15');
    const e = blockToEvent(blocks[1]!);
    expect(e.end - e.start).toBe(45 * 60_000);
    expect(new Date(e.start).getHours()).toBe(9);
  });
});

describe('to-do sections', () => {
  it('puts every task in exactly one of overdue, today, upcoming and done', () => {
    const list = [
      task({ id: 'late', dueAt: at(10) }),
      task({ id: 'today', dueAt: at(12) }),
      task({ id: 'ticked-today', dueAt: at(14), done: true, doneAt: NOW }),
      task({ id: 'tomorrow', dueAt: at(13) }),
      task({ id: 'someday' }),
      task({ id: 'old', dueAt: at(8), done: true, doneAt: at(8) }),
    ];
    const ids = Object.fromEntries(Object.entries(taskSections(list, NOW)).map(([k, v]) => [k, v.map((t) => t.id)]));
    expect(ids).toEqual({ overdue: ['late'], today: ['today', 'ticked-today'], upcoming: ['tomorrow', 'someday'], done: ['old'] });
  });
});
