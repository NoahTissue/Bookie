import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { canvasAdapter } from '../src/adapters/canvas';
import * as fx from '../src/adapters/fixtures/canvas';
import { brightspaceAdapter } from '../src/adapters/others';
import { isBuiltInHost } from '../src/core/matches';
import { DEFAULT_SETTINGS } from '../src/core/storage';
import { hasQuizDom, isQuizUrl } from '../src/features/quiz/safe-mode';
import { createSafeModeWatcher } from '../src/features/quiz/watcher';
import { resolveTheme } from '../src/features/themes/resolve';
import type { ThemeEngine } from '../src/features/themes/engine';
import { clearCardDecorations, decorateCards } from '../src/ui/card-badges';

const HOME = 'https://s.instructure.com/courses/1';
const TAKE = 'https://s.instructure.com/courses/1/quizzes/7/take';

/** Lets MutationObserver callbacks run without advancing timers. */
const mutations = async () => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
  await new Promise<void>((r) => queueMicrotask(r));
};

describe('Quiz Safe Mode watcher (SPA transitions)', () => {
  let href = HOME;
  const changes: boolean[] = [];
  const settled = vi.fn();
  let watcher: ReturnType<typeof createSafeModeWatcher>;

  beforeEach(() => {
    vi.useFakeTimers();
    href = HOME;
    changes.length = 0;
    settled.mockClear();
    document.body.innerHTML = '<main></main>';
    watcher = createSafeModeWatcher({ doc: document, platform: 'canvas', href: () => href, initial: false, onChange: (v) => changes.push(v), onSettled: settled });
  });
  afterEach(() => {
    watcher.destroy();
    vi.useRealTimers();
  });

  const exam = () => {
    const form = document.createElement('form');
    form.id = 'submit_quiz_form';
    return form;
  };

  it('suspends as soon as exam content appears, without waiting for the throttle', async () => {
    document.querySelector('main')!.append(exam());
    await vi.waitFor(() => expect(changes).toEqual([true]), { timeout: 100, interval: 1 });
    expect(settled).not.toHaveBeenCalled();
  });

  it('lifts Safe Mode when the exam content is removed (removal-only mutations count)', async () => {
    const form = exam();
    document.querySelector('main')!.append(form);
    await mutations();
    await vi.advanceTimersByTimeAsync(400);
    form.remove();
    await mutations();
    await vi.advanceTimersByTimeAsync(400);
    expect(changes).toEqual([true, false]);
  });

  it('suspends for an iframe whose src is set after insertion', async () => {
    const frame = document.createElement('div');
    document.body.append(frame);
    await mutations();
    const form = document.createElement('form');
    frame.append(form);
    await mutations();
    form.setAttribute('action', 'https://x.quiz-lti-iad-prod.instructure.com/lti/launch');
    await mutations();
    expect(watcher.suspended).toBe(true);
  });

  it('is not starved by a page that never stops changing', async () => {
    for (let i = 0; i < 10; i++) {
      document.body.append(document.createElement('span'));
      await mutations();
      await vi.advanceTimersByTimeAsync(100);
    }
    expect(settled.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('suspends on the destination URL and resumes only once the address has changed', async () => {
    watcher.navigate(TAKE);
    expect(changes).toEqual([true]);
    href = TAKE;
    await vi.advanceTimersByTimeAsync(400);
    expect(watcher.suspended).toBe(true);

    // Leaving: the quiz is still on screen until the navigation commits.
    watcher.navigate(HOME);
    await vi.advanceTimersByTimeAsync(400);
    expect(watcher.suspended).toBe(true);
    href = HOME;
    watcher.navigate(HOME);
    await vi.advanceTimersByTimeAsync(400);
    expect(changes).toEqual([true, false]);
  });

  it('ignores Bookie’s own elements and stops observing when destroyed', async () => {
    document.documentElement.append(document.createElement('bookie-ui'));
    await mutations();
    await vi.advanceTimersByTimeAsync(400);
    expect(settled).not.toHaveBeenCalled();
    watcher.destroy();
    document.body.append(exam());
    await mutations();
    expect(changes).toEqual([]);
    document.querySelector('bookie-ui')?.remove();
  });
});

describe('quiz detection', () => {
  it('treats the Moodle quiz landing page as a quiz', () => {
    expect(isQuizUrl('https://moodle.x.org/mod/quiz/view.php?id=4', 'moodle')).toBe(true);
  });
  it('sees the New Quizzes launch form', () => {
    document.body.innerHTML = '<form action="https://x.quiz-lti-pdx.instructure.com/lti/launch"></form>';
    expect(hasQuizDom()).toBe(true);
    document.body.innerHTML = '';
  });
});

describe('course card decorations are fully reversible', () => {
  const settings = { ...DEFAULT_SETTINGS, courseStyle: { 'o|101': { nickname: 'Cells', color: '3' } } };
  const resolved = resolveTheme(DEFAULT_SETTINGS, [], new Date(), false);
  const engine = { current: resolved, tokenCss: () => ':host{}' } as unknown as ThemeEngine;
  const course = { key: 'o|101', id: '101', origin: 'o', platform: 'canvas' as const, name: 'BIO', url: '', scorePercent: 90 };

  it('restores the LMS’s own colors, names and layout', () => {
    document.body.innerHTML = fx.dashboardHtml;
    const hero = document.querySelector<HTMLElement>('.ic-DashboardCard__header_hero')!;
    hero.setAttribute('style', 'background-color: rgb(1, 2, 3);');
    const before = document.body.innerHTML;

    decorateCards(canvasAdapter, [course], settings, engine);
    decorateCards(canvasAdapter, [course], settings, engine); // idempotent
    expect(document.querySelectorAll('bookie-badge')).toHaveLength(1);
    expect(document.body.textContent).toContain('Cells');
    expect(hero.style.backgroundColor).not.toBe('rgb(1, 2, 3)');

    clearCardDecorations();
    expect(document.querySelector('bookie-badge')).toBeNull();
    expect(document.body.textContent).toContain('BIO 201: Cell Biology');
    expect(document.body.textContent).not.toContain('Cells');
    expect(hero.style.backgroundColor).toBe('rgb(1, 2, 3)');
    expect(document.querySelector('[title]')?.getAttribute('title') ?? '').not.toContain('BIO 201: Cell Biology');
    expect(before).toContain('rgb(1, 2, 3)');
  });

  it('also clears cards inside shadow roots (Brightspace)', () => {
    document.body.innerHTML = '<d2l-my-courses></d2l-my-courses>';
    const sr = document.querySelector('d2l-my-courses')!.attachShadow({ mode: 'open' });
    sr.innerHTML = '<d2l-card><a href="/d2l/home/101">BIO</a></d2l-card>';
    decorateCards(brightspaceAdapter, [course], settings, engine);
    expect(sr.querySelector('bookie-badge')).not.toBeNull();
    clearCardDecorations();
    expect(sr.querySelector('bookie-badge')).toBeNull();
  });
});

describe('built-in hosts', () => {
  it.each([
    ['school.instructure.com', true],
    ['classroom.google.com', true],
    ['d2l.com', true],
    ['evil-instructure.com', false],
    ['learn.school.edu', false],
    ['www.google.com', false],
  ])('%s → %s', (host, expected) => {
    expect(isBuiltInHost(host)).toBe(expected);
  });
});
