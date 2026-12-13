import type { Course, Platform, Task } from '../core/types';

/** querySelectorAll that also descends into open shadow roots (Brightspace uses web components).
 * Bounded so a pathological page can't stall the content script. */
export function deepQueryAll<T extends Element = HTMLElement>(root: ParentNode, selector: string, limit = 400): T[] {
  const out: T[] = [];
  const stack: ParentNode[] = [root];
  let visitedRoots = 0;
  while (stack.length && out.length < limit && visitedRoots < 200) {
    const node = stack.pop()!;
    visitedRoots++;
    for (const el of node.querySelectorAll<T>(selector)) {
      out.push(el);
      if (out.length >= limit) break;
    }
    for (const el of node.querySelectorAll('*')) {
      const sr = (el as HTMLElement).shadowRoot;
      if (sr) stack.push(sr);
    }
  }
  return out;
}

export function text(el: Element | null | undefined): string {
  return (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/** Course list from links whose href matches `re` (first capture group = course id). */
export function scrapeCourseLinks(
  root: ParentNode,
  re: RegExp,
  origin: string,
  platform: Platform,
  deep = false,
): Course[] {
  const anchors = deep ? deepQueryAll<HTMLAnchorElement>(root, 'a[href]') : [...root.querySelectorAll<HTMLAnchorElement>('a[href]')];
  const seen = new Map<string, Course>();
  for (const a of anchors) {
    const href = a.getAttribute('href') ?? '';
    const m = re.exec(href);
    if (!m) continue;
    const id = m[1]!;
    const name = (a.getAttribute('aria-label') || a.getAttribute('title') || text(a)).slice(0, 120);
    if (!name || name.length < 2) continue;
    const prev = seen.get(id);
    // Prefer the longest human label for a course (cards beat breadcrumb links).
    if (prev && prev.name.length >= name.length) continue;
    seen.set(id, {
      key: `${origin}|${id}`,
      id,
      origin,
      platform,
      name,
      url: absolute(href, origin),
    });
  }
  return [...seen.values()];
}

export function absolute(href: string, origin: string): string {
  try {
    const url = new URL(href, origin);
    return url.protocol === 'https:' && url.origin === origin ? url.href : origin;
  } catch {
    return origin;
  }
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

/**
 * Pull a due date out of free text like "Due Mar 3 at 11:59 PM", "Due: 3 March 2026, 23:59",
 * "Friday, 5 December 2026, 11:59 PM". Year defaults to the next occurrence after `now`.
 * Returns epoch ms or undefined.
 */
export function parseLooseDate(s: string, now: number): number | undefined {
  const str = s.replace(/\s+/g, ' ');
  const iso = /\b(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/.exec(str);
  if (iso) {
    const [, y, mo, d, h, mi] = iso;
    return new Date(+y!, +mo! - 1, +d!, h ? +h : 23, mi ? +mi : 59).getTime();
  }
  const mon = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?';
  const time = '(?:,?\\s*(?:at\\s*)?(\\d{1,2})(?::(\\d{2}))?\\s*([ap]\\.?m\\.?)?)?';
  // Month-first: "Mar 3, 2026 at 11:59 pm"
  let m = new RegExp(`\\b${mon}\\s+(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?${time}`, 'i').exec(str);
  let month: number, day: number, year: number | undefined, hh: string | undefined, mm: string | undefined, ap: string | undefined;
  if (m) {
    month = MONTHS.indexOf(m[1]!.toLowerCase().slice(0, 3));
    day = +m[2]!;
    year = m[3] ? +m[3] : undefined;
    [hh, mm, ap] = [m[4], m[5], m[6]];
  } else {
    // Day-first: "5 December 2026, 11:59 PM"
    m = new RegExp(`\\b(\\d{1,2})(?!\\d)(?:st|nd|rd|th)?\\s+${mon}(?:,?\\s*(\\d{4}))?${time}`, 'i').exec(str);
    if (!m) return undefined;
    day = +m[1]!;
    month = MONTHS.indexOf(m[2]!.toLowerCase().slice(0, 3));
    year = m[3] ? +m[3] : undefined;
    [hh, mm, ap] = [m[4], m[5], m[6]];
  }
  let hour = hh !== undefined ? +hh : 23;
  const minute = mm !== undefined ? +mm : hh !== undefined ? 0 : 59;
  if (ap) {
    const pm = ap.toLowerCase().startsWith('p');
    if (pm && hour < 12) hour += 12;
    if (!pm && hour === 12) hour = 0;
  }
  const nowD = new Date(now);
  let y = year ?? nowD.getFullYear();
  let t = new Date(y, month, day, hour, minute).getTime();
  // No explicit year and the date is far in the past: it's probably next year.
  if (year === undefined && t < now - 180 * 86_400_000) t = new Date(++y, month, day, hour, minute).getTime();
  return Number.isFinite(t) ? t : undefined;
}

/** Find assignment-ish links and the due date in their row. Shared by DOM adapters. */
export function scrapeDueItems(
  root: ParentNode,
  opts: {
    origin: string;
    itemSelector: string;
    linkSelector?: string;
    dateSelector?: string;
    now: number;
    idPrefix: string;
    deep?: boolean;
    courseFor?: (el: Element) => { key?: string; name?: string };
  },
): Task[] {
  const rows = opts.deep ? deepQueryAll(root, opts.itemSelector) : [...root.querySelectorAll<HTMLElement>(opts.itemSelector)];
  const tasks: Task[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    const a = (opts.linkSelector ? row.querySelector<HTMLAnchorElement>(opts.linkSelector) : null) ??
      (row.matches('a[href]') ? (row as HTMLAnchorElement) : row.querySelector<HTMLAnchorElement>('a[href]'));
    if (!a) continue;
    const href = absolute(a.getAttribute('href') ?? '', opts.origin);
    const title = (a.getAttribute('aria-label') || text(a)).slice(0, 200);
    if (!title || seen.has(href)) continue;
    seen.add(href);
    const dateEl = opts.dateSelector ? row.querySelector(opts.dateSelector) : null;
    const ts = dateEl?.getAttribute('data-timestamp');
    const dt = dateEl?.getAttribute('datetime');
    let dueAt = ts ? +ts * 1000 : dt ? Date.parse(dt) : undefined;
    if (dueAt === undefined || Number.isNaN(dueAt)) dueAt = parseLooseDate(text(dateEl ?? row), opts.now);
    const course = opts.courseFor?.(row) ?? {};
    tasks.push({
      id: `${opts.origin}|${opts.idPrefix}:${hashString(href)}`,
      source: 'lms',
      title,
      dueAt,
      url: href,
      courseKey: course.key,
      courseName: course.name,
      done: false,
      subtasks: [],
    });
  }
  return tasks;
}

export function hashString(s: string): string {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}
