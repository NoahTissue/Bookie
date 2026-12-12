export function uid(prefix = ''): string {
  const rand = crypto.getRandomValues(new Uint32Array(2));
  return prefix + Date.now().toString(36) + rand[0]!.toString(36) + rand[1]!.toString(36).slice(0, 4);
}

export const DAY_MS = 86_400_000;

/** Local calendar date as YYYY-MM-DD. */
export function dateKey(t: number | Date): string {
  const d = typeof t === 'number' ? new Date(t) : t;
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function startOfDay(t: number): number {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function addDays(t: number, n: number): number {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Monday of the week containing t, at 00:00 local. */
export function startOfWeek(t: number): number {
  const d = new Date(startOfDay(t));
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

const rtf = typeof Intl !== 'undefined' ? new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' }) : null;

/** "Today 11:59 PM", "Tomorrow", "Fri", "Mar 3", "2 days ago". */
export function formatDue(dueAt: number, now: number): string {
  const days = Math.round((startOfDay(dueAt) - startOfDay(now)) / DAY_MS);
  const time = new Date(dueAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  if (days === 0) return `Today ${time}`;
  if (days === 1) return `Tomorrow ${time}`;
  if (days < 0) return rtf ? rtf.format(days, 'day') : `${-days}d ago`;
  if (days < 7) return new Date(dueAt).toLocaleDateString(undefined, { weekday: 'short' }) + ` ${time}`;
  return new Date(dueAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

export function debounce<A extends unknown[]>(fn: (...a: A) => void, ms: number) {
  let t: ReturnType<typeof setTimeout> | undefined;
  const wrapped = (...a: A) => {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
  wrapped.cancel = () => t && clearTimeout(t);
  return wrapped;
}

export function round(n: number, places = 2): number {
  const f = 10 ** places;
  return Math.round(n * f) / f;
}

export function minutesToHHMM(mins: number): string {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function hhmmToMinutes(s: string): number {
  const [h, m] = s.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

const COURSE_CODE = /\b([A-Z]{2,4})[ -]?\d{3,4}[A-Z]?(?![A-Za-z0-9])/g;
const TERM_WORD = /^(FA|SP|SU|SS|FALL|SPR|SUM|WIN|TERM|AY|FY)$/;
const TERM_PREFIX = /^(fall|spring|summer|winter)(\s+[abc])?\s+\d{4}\s*[-–:|]?\s*/i;

/** A chip-sized course name: its code ("PHY2048") if there is one, else the name without
 * the term, cut between words. */
export function courseLabel(name: string): string {
  for (const m of name.matchAll(COURSE_CODE)) if (!TERM_WORD.test(m[1]!)) return m[0];
  const plain = name.replace(TERM_PREFIX, '') || name;
  if (plain.length <= 24) return plain;
  const cut = plain.slice(0, 24);
  const space = cut.lastIndexOf(' ');
  return `${cut.slice(0, space > 8 ? space : 23).trimEnd()}…`;
}
