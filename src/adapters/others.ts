import type { Course } from '../core/types';
import { absolute, deepQueryAll, scrapeCourseLinks, scrapeDueItems, text } from './dom';
import type { AdapterContext, CourseCardRef, LmsAdapter } from './types';

/** Attach a course to a task row by looking for a course link or name in its row. */
function courseFinder(courses: Course[], re: RegExp) {
  return (row: Element) => {
    const scope = row.closest('[data-course-id], .course, .coursebox, li, article') ?? row;
    for (const link of scope.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      const m = re.exec(link.getAttribute('href') ?? '');
      const c = m && courses.find((x) => x.id === m[1]);
      if (c) return { key: c.key, name: c.name };
    }
    const hay = text(scope).toLowerCase();
    const c = courses.find((x) => x.name.length > 3 && hay.includes(x.name.toLowerCase()));
    return c ? { key: c.key, name: c.name } : {};
  };
}

function cardsFrom(root: ParentNode, cardSel: string, re: RegExp, titleSel: string, deep = false): CourseCardRef[] {
  const cards = deep ? deepQueryAll(root, cardSel, 100) : [...root.querySelectorAll<HTMLElement>(cardSel)];
  const out: CourseCardRef[] = [];
  for (const card of cards) {
    const link = card.matches('a[href]') ? (card as HTMLAnchorElement) : card.querySelector<HTMLAnchorElement>('a[href]');
    const m = re.exec(link?.getAttribute('href') ?? card.getAttribute('href') ?? '');
    if (!m) continue;
    out.push({ courseId: m[1]!, card, badgeAnchor: card, titleEl: card.querySelector<HTMLElement>(titleSel) });
  }
  return out;
}

// ----------------------------------------------------------------- Brightspace (D2L)

const D2L_COURSE = /\/d2l\/(?:home|lp\/[^/]+)\/(\d+)/;

export const brightspaceAdapter: LmsAdapter = {
  platform: 'brightspace',
  label: 'Brightspace',
  capabilities: { grades: false, lmsTasks: true },
  cardContainerSelector: 'd2l-my-courses, d2l-enrollment-card',
  async load(ctx: AdapterContext) {
    // My Courses and the nav are web components with open shadow roots.
    const courses = scrapeCourseLinks(ctx.root, D2L_COURSE, ctx.origin, 'brightspace', true);
    const tasks = scrapeDueItems(ctx.root, {
      origin: ctx.origin,
      itemSelector:
        'd2l-work-to-do-activity-list-item, .d2l-datalist-item, [class*="activity-list-item"], li:has(a[href*="/d2l/lms/dropbox/"]), li:has(a[href*="/d2l/lms/quizzing/"])',
      linkSelector: 'a[href*="/d2l/"]',
      dateSelector: 'time, .d2l-dates-text, [class*="date"], d2l-status-indicator + *',
      now: ctx.now,
      idPrefix: 'd2l',
      deep: true,
      courseFor: courseFinder(courses, D2L_COURSE),
    });
    return { courses, tasks: tasks.filter((t) => t.dueAt !== undefined) };
  },
  findCourseCards: (root) => cardsFrom(root, 'd2l-enrollment-card, d2l-card', D2L_COURSE, '.d2l-card-content, [slot="content"]', true),
};

// ----------------------------------------------------------------- Blackboard (Learn Ultra + Original)

const BB_COURSE = /(?:\/ultra\/courses\/|course_id=)(_\d+_\d+)/;

export const blackboardAdapter: LmsAdapter = {
  platform: 'blackboard',
  label: 'Blackboard',
  capabilities: { grades: false, lmsTasks: true },
  cardContainerSelector: '.course-org-list, .base-courses-container, #module\\:_4_1',
  async load(ctx) {
    const courses = scrapeCourseLinks(ctx.root, BB_COURSE, ctx.origin, 'blackboard');
    const tasks = scrapeDueItems(ctx.root, {
      origin: ctx.origin,
      itemSelector:
        '.activity-stream .element-details, .stream-item, .due-date-item, [data-analytics-id*="dueDate"], #calendar-stream li, .js-upcoming li',
      dateSelector: '.due-date, time, [class*="due"]',
      now: ctx.now,
      idPrefix: 'bb',
      courseFor: courseFinder(courses, BB_COURSE),
    });
    return { courses, tasks: tasks.filter((t) => t.dueAt !== undefined) };
  },
  findCourseCards: (root) =>
    cardsFrom(root, '.course-element-card, .default-course-card, article.course-card', BB_COURSE, '.course-title, h4, h3'),
};

// ----------------------------------------------------------------- Moodle

const MOODLE_COURSE = /\/course\/view\.php\?(?:[^#]*&)?id=(\d+)/;

export const moodleAdapter: LmsAdapter = {
  platform: 'moodle',
  label: 'Moodle',
  capabilities: { grades: false, lmsTasks: true },
  cardContainerSelector: '[data-region="courses-view"], .dashboard-card-deck, .frontpage-course-list-enrolled',
  async load(ctx) {
    const courses = scrapeCourseLinks(ctx.root, MOODLE_COURSE, ctx.origin, 'moodle');
    // Timeline block: items grouped under day headers carrying data-timestamp.
    const timeline = [...ctx.root.querySelectorAll<HTMLElement>('[data-region="event-list-item"]')];
    const tasks = scrapeDueItems(ctx.root, {
      origin: ctx.origin,
      itemSelector: '[data-region="event-list-item"], .block_calendar_upcoming .event, .calendar_event_course, .upcoming .event',
      linkSelector: 'a[href*="/mod/"]',
      dateSelector: '.date, small, time, [data-region="event-list-content-date"]',
      now: ctx.now,
      idPrefix: 'moodle',
      courseFor: courseFinder(courses, MOODLE_COURSE),
    });
    // Timeline rows carry only the time; their day comes from the group header.
    for (const row of timeline) {
      const group = row.closest('[data-region="event-list-content-date"], [data-region="day-content"]')?.parentElement;
      const header = group?.querySelector('[data-timestamp]');
      const ts = header?.getAttribute('data-timestamp');
      const link = row.querySelector<HTMLAnchorElement>('a[href*="/mod/"]');
      const task = link && tasks.find((t) => t.url === absolute(link.getAttribute('href')!, ctx.origin));
      if (task && ts && Number.isFinite(+ts)) {
        const day = new Date(+ts * 1000);
        const timeM = /(\d{1,2}):(\d{2})\s*([AP]M)?/i.exec(text(row.querySelector('small, .text-muted, .timeline-name + *')));
        let h = timeM ? +timeM[1]! : 23;
        if (timeM?.[3]?.toUpperCase() === 'PM' && h < 12) h += 12;
        if (timeM?.[3]?.toUpperCase() === 'AM' && h === 12) h = 0;
        day.setHours(h, timeM ? +timeM[2]! : 59, 0, 0);
        task.dueAt = day.getTime();
      }
    }
    return { courses, tasks: tasks.filter((t) => t.dueAt !== undefined) };
  },
  findCourseCards: (root) =>
    cardsFrom(root, '.dashboard-card, .coursebox, [data-region="course-content"]', MOODLE_COURSE, '.multiline, .coursename, .aalink'),
};

// ----------------------------------------------------------------- Google Classroom

// Course roots only: post and assignment links would otherwise lend their titles to the course.
const GC_COURSE = /\/c\/([A-Za-z0-9_-]{6,})\/?(?:[?#]|$)/;

export const classroomAdapter: LmsAdapter = {
  platform: 'classroom',
  label: 'Google Classroom',
  // Classroom doesn't expose grades or a due-date feed to the page in a stable way, so
  // Bookie hides those widgets and offers personal tasks, focus and notes instead.
  capabilities: { grades: false, lmsTasks: false },
  async load(ctx) {
    const courses = scrapeCourseLinks(ctx.root, GC_COURSE, ctx.origin, 'classroom');
    return { courses: courses.filter((c) => !/^(stream|classwork|people|grades)$/i.test(c.name)), tasks: [] };
  },
};
