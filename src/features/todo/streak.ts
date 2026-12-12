import { addDays, dateKey } from '../../core/util';

/** Record (or undo) a completion on the local date of `now`. */
export function logCompletion(log: Record<string, number>, now: number, delta: 1 | -1): Record<string, number> {
  const k = dateKey(now);
  const next = { ...log, [k]: Math.max(0, (log[k] ?? 0) + delta) };
  if (next[k] === 0) delete next[k];
  // Keep a year of history.
  const cutoff = dateKey(addDays(now, -400));
  for (const key of Object.keys(next)) if (key < cutoff) delete next[key];
  return next;
}

/**
 * Consecutive days with at least one completed task. Today counts if it has completions;
 * if today has none yet, the streak is still alive from yesterday.
 */
export function currentStreak(log: Record<string, number>, now: number): number {
  let day = now;
  if (!(log[dateKey(day)]! > 0)) day = addDays(day, -1);
  let n = 0;
  while ((log[dateKey(day)] ?? 0) > 0) {
    n++;
    day = addDays(day, -1);
  }
  return n;
}

export function bestStreak(log: Record<string, number>): number {
  const days = Object.keys(log).filter((k) => log[k]! > 0).sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const k of days) {
    if (prev && dateKey(addDays(new Date(prev + 'T12:00:00').getTime(), 1)) === k) run++;
    else run = 1;
    best = Math.max(best, run);
    prev = k;
  }
  return best;
}
