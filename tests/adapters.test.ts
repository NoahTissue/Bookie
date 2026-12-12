import { describe, expect, it } from 'vitest';
import { platformFromHost } from '../src/adapters/detect';
import { parseLooseDate, scrapeCourseLinks } from '../src/adapters/dom';
import { brightspaceAdapter, classroomAdapter, moodleAdapter } from '../src/adapters/others';
import { hasQuizDom, isLockdownBrowser, isQuizUrl, shouldSuspend } from '../src/features/quiz/safe-mode';

const NOW = new Date(2026, 11, 12, 10, 0).getTime();

describe('platform detection', () => {
  it.each([
    ['school.instructure.com', 'canvas'],
    ['canvas.state.edu', 'canvas'],
    ['myschool.brightspace.com', 'brightspace'],
    ['d2l.college.edu', 'brightspace'],
    ['uni.blackboard.com', 'blackboard'],
    ['learn.uni.edu', 'blackboard'],
    ['moodle.school.org', 'moodle'],
    ['school.moodlecloud.com', 'moodle'],
    ['classroom.google.com', 'classroom'],
    ['www.google.com', null],
    ['lms.myschool.edu', null],
  ])('%s → %s', (host, expected) => {
    expect(platformFromHost(host)).toBe(expected);
  });
});

describe('Quiz Safe Mode', () => {
  it.each([
    ['https://s.instructure.com/courses/1/quizzes/22/take', 'canvas'],
    ['https://s.instructure.com/courses/1/quizzes/22', 'canvas'],
    ['https://d2l.x.edu/d2l/lms/quizzing/user/attempt/quiz_start_frame_auto.d2l?ou=1', 'brightspace'],
    ['https://x.blackboard.com/webapps/assessment/take/launch.jsp?course_id=_1_1', 'blackboard'],
    ['https://x.blackboard.com/ultra/courses/_1_1/outline/assessment/_2_1/overview', 'blackboard'],
    ['https://moodle.x.org/mod/quiz/attempt.php?attempt=5&cmid=9', 'moodle'],
    ['https://lms.x.edu/exam/42/start', undefined],
    ['https://x.edu/proctoring/session', undefined],
  ] as const)('suspends on %s', (url, platform) => {
    expect(isQuizUrl(url, platform)).toBe(true);
  });

  it.each([
    'https://s.instructure.com/courses/1/quizzes',
    'https://s.instructure.com/courses/1/assignments/5',
    'https://moodle.x.org/course/view.php?id=3',
    'https://s.instructure.com/',
  ])('does not suspend on %s', (url) => {
    expect(isQuizUrl(url, 'canvas')).toBe(false);
  });

  it('detects embedded New Quizzes and lockdown browsers', () => {
    document.body.innerHTML = '<iframe src="https://x.quiz-lti-iad-prod.instructure.com/lti/launch"></iframe>';
    expect(hasQuizDom()).toBe(true);
    document.body.innerHTML = '<main>Syllabus</main>';
    expect(hasQuizDom()).toBe(false);
    expect(isLockdownBrowser('Mozilla/5.0 LockDown Browser 2.1')).toBe(true);
    expect(shouldSuspend('https://s.instructure.com/', 'canvas', document, 'Mozilla/5.0 Chrome/140')).toBe(false);
  });
});

describe('loose date parsing', () => {
  it.each([
    ['Due Dec 15 at 11:59pm', new Date(2026, 11, 15, 23, 59)],
    ['Due: 3 January 2027, 9:00 AM', new Date(2027, 0, 3, 9, 0)],
    ['Friday, 18 December, 12:00 PM', new Date(2026, 11, 18, 12, 0)],
    ['2026-12-20T14:30', new Date(2026, 11, 20, 14, 30)],
    ['Jan 4', new Date(2027, 0, 4, 23, 59)], // no year, would be months in the past → next year
  ])('%s', (s, expected) => {
    expect(parseLooseDate(s, NOW)).toBe(expected.getTime());
  });

  it('returns undefined when there is no date', () => {
    expect(parseLooseDate('Submitted', NOW)).toBeUndefined();
  });
});

describe('DOM adapters', () => {
  it('Moodle: courses and timeline items with day headers', async () => {
    const day = Math.floor(new Date(2026, 11, 14).getTime() / 1000);
    document.body.innerHTML = `
      <section data-region="courses-view">
        <div class="dashboard-card"><a href="https://moodle.x.org/course/view.php?id=7"><span class="multiline">Chemistry 101</span></a></div>
      </section>
      <div data-region="day-content"><h5 data-timestamp="${day}">Monday, 14 December 2026</h5>
        <div data-region="event-list-content-date">
          <div data-region="event-list-item"><a href="/mod/assign/view.php?id=44">Titration report is due</a><small>Chemistry 101 · 11:59 PM</small></div>
        </div>
      </div>`;
    const data = await moodleAdapter.load({ origin: 'https://moodle.x.org', root: document, now: NOW });
    expect(data.courses).toEqual([expect.objectContaining({ id: '7', name: 'Chemistry 101' })]);
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0]).toMatchObject({ title: 'Titration report is due', courseName: 'Chemistry 101' });
    expect(data.tasks[0]!.dueAt).toBe(new Date(2026, 11, 14, 23, 59).getTime());
  });

  it('Brightspace: reads course links inside open shadow roots', async () => {
    document.body.innerHTML = '<d2l-my-courses></d2l-my-courses>';
    const host = document.querySelector('d2l-my-courses')!;
    const sr = host.attachShadow({ mode: 'open' });
    sr.innerHTML = '<d2l-enrollment-card><a href="/d2l/home/6606">PSYC 100 - Intro Psychology</a></d2l-enrollment-card>';
    const data = await brightspaceAdapter.load({ origin: 'https://x.brightspace.com', root: document, now: NOW });
    expect(data.courses.map((c) => c.name)).toEqual(['PSYC 100 - Intro Psychology']);
  });

  it('Classroom: courses only, no LMS tasks or grades', async () => {
    document.body.innerHTML = '<a href="/c/NjQ4MTA2NzU0" aria-label="AP Literature">AP Lit</a><a href="/c/NjQ4MTA2NzU0/a/1/details">x</a>';
    const data = await classroomAdapter.load({ origin: 'https://classroom.google.com', root: document, now: NOW });
    expect(data.courses.map((c) => c.name)).toEqual(['AP Literature']);
    expect(data.tasks).toEqual([]);
    expect(classroomAdapter.capabilities).toEqual({ grades: false, lmsTasks: false });
  });

  it('prefers the longest label for a course', () => {
    document.body.innerHTML = '<a href="/courses/5">BIO</a><a href="/courses/5/grades">BIO 201: Cell Biology</a>';
    expect(scrapeCourseLinks(document, /\/courses\/(\d+)/, 'https://s.instructure.com', 'canvas')[0]!.name).toBe('BIO 201: Cell Biology');
  });
});
