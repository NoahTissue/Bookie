import type { StudyBlock, Task } from '../../core/types';
import { addDays, dateKey, hhmmToMinutes, parseDateKey, startOfWeek } from '../../core/util';
import type { CalendarEvent } from './ics';

export function weekDays(anchor: number): string[] {
  const mon = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => dateKey(addDays(mon, i)));
}

export function blocksForWeek(blocks: StudyBlock[], anchor: number): Record<string, StudyBlock[]> {
  const days = weekDays(anchor);
  const out: Record<string, StudyBlock[]> = Object.fromEntries(days.map((d) => [d, [] as StudyBlock[]]));
  for (const b of blocks) out[b.date]?.push(b);
  for (const d of days) out[d]!.sort((a, b) => hhmmToMinutes(a.start) - hhmmToMinutes(b.start));
  return out;
}

export function blockStart(b: StudyBlock): number {
  const d = parseDateKey(b.date);
  d.setMinutes(hhmmToMinutes(b.start));
  return d.getTime();
}

export function blockToEvent(b: StudyBlock, task?: Task): CalendarEvent {
  const start = blockStart(b);
  return {
    uid: `block-${b.id}`,
    title: b.title,
    start,
    end: start + b.minutes * 60_000,
    description: task ? `Study block for: ${task.title}${task.courseName ? ` (${task.courseName})` : ''}` : 'Study block planned in Bookie',
    url: task?.url,
  };
}

export function minutesPlanned(blocks: StudyBlock[]): number {
  return blocks.reduce((a, b) => a + b.minutes, 0);
}

/** Next free start time on a day after existing blocks, defaulting to 16:00. */
export function nextFreeStart(dayBlocks: StudyBlock[], fallback = '16:00'): string {
  if (!dayBlocks.length) return fallback;
  const end = Math.max(...dayBlocks.map((b) => hhmmToMinutes(b.start) + b.minutes));
  const m = Math.min(end + 15, 23 * 60);
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function dueEvent(t: Task): CalendarEvent | null {
  if (t.dueAt === undefined) return null;
  return {
    uid: `due-${t.id}`,
    title: `Due: ${t.title}`,
    start: t.dueAt - 30 * 60_000,
    end: t.dueAt,
    description: t.courseName,
    url: t.url,
  };
}
