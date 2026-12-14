import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { canvasAdapter, mapAssignmentGroups } from '../src/adapters/canvas';
import * as fx from '../src/adapters/fixtures/canvas';
import { nextLink } from '../src/adapters/http';
import { classroomAdapter, moodleAdapter } from '../src/adapters/others';
import { syncRegisteredScripts } from '../src/core/domains';
import { cleanNote, validateMsg } from '../src/core/messages';
import { customDomainsItem, gradeHistoryItem, recordGrades } from '../src/core/storage';
import type { CourseGrades, GradeCategory } from '../src/core/types';
import { categoryResult, coursePercent, neededOnItem } from '../src/features/grades/whatif';
import { createSaver } from '../src/features/notes/saver';
import { renderMarkdown } from '../src/features/notes/markdown';
import { themeVars } from '../src/features/themes/css';
import { BUILT_IN_THEMES } from '../src/features/themes/presets';
import { parseQuickDue } from '../src/features/todo/actions';
import { keepFocus } from '../src/ui/shell';
import { SHADOW_CSS } from '../src/ui/shadow-css';

const NOW = new Date(2026, 11, 12, 10).getTime();

const cat = (id: string, weight: number, scores: [number | null, number][], extra: Partial<GradeCategory> = {}): GradeCategory => ({
  id,
  name: id,
  weight,
  items: scores.map(([score, pointsPossible], i) => ({ id: `${id}${i}`, name: `${id} ${i}`, score, pointsPossible })),
  ...extra,
});
const course = (categories: GradeCategory[], weighted = true): CourseGrades => ({ courseKey: 'k', weighted, categories });

describe('grade math edge cases', () => {
  it('does not scale down weights that add to more than 100% (Canvas extra credit)', () => {
    expect(coursePercent(course([cat('a', 100, [[80, 100]]), cat('bonus', 5, [[10, 10]])]))).toBeCloseTo(85);
  });

  it('still redistributes when graded weights add to less than 100%', () => {
    expect(coursePercent(course([cat('a', 30, [[90, 100]]), cat('b', 70, [[null, 100]])]))).toBeCloseTo(90);
  });

  it('returns null, never NaN, when nothing is gradable', () => {
    expect(coursePercent(course([]))).toBeNull();
    expect(coursePercent(course([cat('a', 0, [[5, 10]])]))).toBeNull();
    expect(coursePercent(course([cat('a', 50, [[null, 10]])], false))).toBeNull();
    expect(coursePercent(course([cat('a', 50, [[5, 0]])], false))).toBeNull();
    expect(neededOnItem(course([cat('a', 100, [[null, 0]])]), 'a0', 90)).toBeNull();
  });

  it('applies drop-highest and never-drop rules', () => {
    const c = cat('q', 100, [[2, 10], [6, 10], [10, 10]], { dropLowest: 1, dropHighest: 1 });
    expect(categoryResult(c).pct).toBeCloseTo(60);
    // q0 is protected, and one droppable item always remains.
    expect(categoryResult({ ...c, neverDrop: ['q0'] }).dropped).toEqual(['q1']);
    expect(categoryResult({ ...c, dropLowest: 0, dropHighest: 9 }).pct).toBeCloseTo(20); // never drops everything
  });

  it('maps Canvas drop rules, including numeric never_drop ids', () => {
    const g = mapAssignmentGroups([{ id: 1, name: 'Q', rules: { drop_lowest: 1, drop_highest: 2, never_drop: [9] } }], 'k', false);
    expect(g.categories[0]).toMatchObject({ dropLowest: 1, dropHighest: 2, neverDrop: ['9'], items: [] });
  });
});

describe('Canvas resilience', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('keeps courses when the planner and to-do answer with error objects', async () => {
    vi.stubGlobal('fetch', async (url: string) =>
      new Response(url.includes('/users/self/courses') ? JSON.stringify(fx.coursesJson) : '{"errors":[{"message":"nope"}]}'),
    );
    const data = await canvasAdapter.load({ origin: fx.ORIGIN, root: document, now: NOW });
    expect(data.courses).toHaveLength(3);
    expect(data.courses.find((c) => c.id === '103')?.scorePercent).toBeNull(); // hidden total
    expect(data.tasks).toEqual([]);
  });

  it('does not name a course after one of its assignments when scraping', async () => {
    vi.stubGlobal('fetch', async () => new Response('', { status: 401 }));
    document.body.innerHTML = '<a href="/courses/5">BIO</a><a href="/courses/5/assignments/9">A much longer assignment title</a>';
    const data = await canvasAdapter.load({ origin: fx.ORIGIN, root: document, now: NOW });
    expect(data.courses.map((c) => c.name)).toEqual(['BIO']);
  });

  it('reads a next link whose URL contains commas', () => {
    expect(nextLink('<https://x/api?include=a,b&page=2>; rel="next", <https://x/api?page=9>; rel="last"')).toBe('https://x/api?include=a,b&page=2');
    expect(nextLink('<https://x/api?page=1>; rel="current"')).toBeNull();
  });
});

describe('unfamiliar school themes', () => {
  it('Classroom ignores post links when naming courses', async () => {
    document.body.innerHTML = '<a href="/c/NjQ4MTA2NzU0">Biology</a><a href="/c/NjQ4MTA2NzU0/p/1/details">A long announcement about Friday</a>';
    const data = await classroomAdapter.load({ origin: 'https://classroom.google.com', root: document, now: NOW });
    expect(data.courses.map((c) => c.name)).toEqual(['Biology']);
  });

  it('Moodle survives junk hrefs and timestamps', async () => {
    document.body.innerHTML = `<div data-region="day-content"><h5 data-timestamp="soon">?</h5><div data-region="event-list-content-date">
      <div data-region="event-list-item"><a href="http://[bad/mod/x">Broken</a><small>Due 20 December, 11:59 PM</small></div></div></div>`;
    const data = await moodleAdapter.load({ origin: 'https://moodle.x.org', root: document, now: NOW });
    expect(data.tasks.every((t) => Number.isFinite(t.dueAt))).toBe(true);
  });
});

describe('message validation', () => {
  const deck = { id: 'd', courseKey: 'general', name: 'n', updatedAt: 1, cards: [] as unknown[] };
  it('rejects hostile shapes without throwing', () => {
    expect(validateMsg({ type: 'decks:put', deck: { ...deck, cards: [null] } })).toBe(false);
    expect(validateMsg({ type: 'decks:put', deck: { ...deck, updatedAt: Number.NaN } })).toBe(false);
    expect(validateMsg({ type: 'decks:put', deck })).toBe(true);
  });
  it('stores only known fields', () => {
    const extra = { id: 'n', courseKey: 'general', title: '', body: '', updatedAt: 1, junk: 'x'.repeat(10) };
    expect(cleanNote(extra)).not.toHaveProperty('junk');
  });
});

describe('custom domain registration', () => {
  it('runs overlapping syncs one at a time, so an id is never registered twice', async () => {
    fakeBrowser.reset();
    await customDomainsItem.setValue([{ origin: 'https://lms.school.edu', platform: 'auto' }]);
    const registered = new Set<string>();
    const tick = () => new Promise((r) => setTimeout(r, 1));
    Object.assign(fakeBrowser, {
      permissions: { contains: async () => true },
      scripting: {
        getRegisteredContentScripts: async () => (await tick(), [...registered].map((id) => ({ id }))),
        unregisterContentScripts: async ({ ids }: { ids: string[] }) => (await tick(), ids.forEach((id) => registered.delete(id))),
        registerContentScripts: async (scripts: { id: string }[]) => {
          await tick();
          for (const s of scripts) {
            if (registered.has(s.id)) throw new Error(`Duplicate script ID '${s.id}'`);
            registered.add(s.id);
          }
        },
      },
    });
    await expect(Promise.all([syncRegisteredScripts('a.js'), syncRegisteredScripts('a.js')])).resolves.toBeDefined();
    expect([...registered]).toEqual(['bookie-custom-all']);
  });
});

describe('grade history', () => {
  it('writes storage only when a point is added', async () => {
    fakeBrowser.reset();
    const spy = vi.spyOn(gradeHistoryItem, 'setValue');
    await recordGrades([{ key: 'k', pct: 90 }], NOW);
    await recordGrades([{ key: 'k', pct: 90 }], NOW + 86_400_000);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

describe('note saving', () => {
  it('keeps one pending save per note and never resurrects a deleted one', async () => {
    vi.useFakeTimers();
    const put = vi.fn(async (_: { id: string; body: string }) => undefined);
    const saver = createSaver(put);
    saver.save({ id: 'a', body: '1' });
    saver.save({ id: 'a', body: '2' });
    saver.save({ id: 'b', body: '3' }); // used to cancel a's pending save
    saver.save({ id: 'c', body: '4' });
    saver.cancel('c'); // deleted
    await vi.advanceTimersByTimeAsync(600);
    expect(put.mock.calls.map(([n]) => n.body)).toEqual(['2', '3']);
    saver.save({ id: 'a', body: '5' });
    saver.flush();
    expect(put).toHaveBeenCalledTimes(3);
    vi.useRealTimers();
  });
});

describe('quick-add words that only look like weekdays', () => {
  it.each(['Buy sunscreen', 'Read the monograph', 'Plan the wedding', 'Study satire', 'Return the thumbdrive'])('%s', (title) => {
    expect(parseQuickDue(title, NOW)).toEqual({ title });
  });
  it.each(['mon', 'monday', 'tues', 'thurs', 'next friday'])('still reads "%s"', (word) => {
    expect(parseQuickDue(`Essay ${word}`, NOW).dueAt).toBeGreaterThan(NOW);
  });
});

describe('markdown links', () => {
  it('leaves underscores and asterisks in addresses alone', () => {
    expect(renderMarkdown('[*paper*](https://a.example/x/_draft_/*v2*)')).toContain(
      '<a href="https://a.example/x/_draft_/*v2*" target="_blank" rel="noopener noreferrer"><em>paper</em></a>',
    );
  });
});

describe('theme tokens', () => {
  it('gives every theme a readable ink for its highlight', () => {
    for (const t of BUILT_IN_THEMES) expect(themeVars(t)['--bk-highlight-text']).toMatch(/^#(1A1917|FFFFFF)$/);
  });
});

describe('injected typography', () => {
  it('is not left on :host, where the host’s inline reset would override it', () => {
    const host = SHADOW_CSS.slice(SHADOW_CSS.indexOf(':host{'), SHADOW_CSS.indexOf('*,*::before'));
    expect(host).not.toMatch(/(^|[;{\n])\s*(font-family|font-size|color):/);
    expect(SHADOW_CSS).toMatch(/\.launcher,\.drawer,\.overlay,\.breath,\.toast,\.peek-scrim,\.peek-pill\{font-family:var\(--bk-font\)/);
  });
});

describe('keyboard focus across re-renders', () => {
  it('returns to the matching control and keeps half-typed text', () => {
    const box = document.createElement('div');
    document.body.replaceChildren(box);
    const paint = () => (box.innerHTML = '<input aria-label="New task"><button aria-label="Close">x</button>');
    paint();
    const input = box.querySelector('input')!;
    input.focus();
    input.value = 'Lab wri';
    const restore = keepFocus(document, box);
    paint();
    restore();
    expect(document.activeElement).toBe(box.querySelector('input'));
    expect(box.querySelector('input')!.value).toBe('Lab wri');
  });
});
