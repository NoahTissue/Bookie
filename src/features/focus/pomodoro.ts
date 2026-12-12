import type { FocusPhase, FocusState, Settings } from '../../core/storage';
import { dateKey } from '../../core/util';

type FocusSettings = Settings['focus'];

export function phaseMs(phase: FocusPhase, s: FocusSettings): number {
  const min = phase === 'work' ? s.work : phase === 'short' ? s.short : s.long;
  return Math.max(1, Math.round(min)) * 60_000;
}

export function remainingMs(st: FocusState, s: FocusSettings, now: number): number {
  if (st.running && st.endsAt) return Math.max(0, st.endsAt - now);
  return st.remaining ?? phaseMs(st.phase, s);
}

export function start(st: FocusState, s: FocusSettings, now: number): FocusState {
  if (st.running) return st;
  return { ...st, running: true, endsAt: now + remainingMs(st, s, now), remaining: undefined };
}

export function pause(st: FocusState, s: FocusSettings, now: number): FocusState {
  if (!st.running) return st;
  return { ...st, running: false, remaining: remainingMs(st, s, now), endsAt: undefined };
}

export function reset(st: FocusState): FocusState {
  return { ...st, running: false, endsAt: undefined, remaining: undefined };
}

/** Move to the next phase. `completed` = the timer ran out (counts a work session). */
export function advance(st: FocusState, s: FocusSettings, now: number, completed: boolean): FocusState {
  const today = dateKey(now);
  let { cycle } = st;
  let count = st.today.date === today ? st.today.count : 0;
  let next: FocusPhase;
  if (st.phase === 'work') {
    if (completed) {
      cycle += 1;
      count += 1;
    }
    next = completed && cycle % Math.max(1, s.longEvery) === 0 ? 'long' : 'short';
  } else {
    next = 'work';
    if (st.phase === 'long') cycle = 0;
  }
  const running = s.autoStart;
  return {
    phase: next,
    running,
    endsAt: running ? now + phaseMs(next, s) : undefined,
    remaining: undefined,
    cycle,
    today: { date: today, count },
  };
}

export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const PHASE_LABEL: Record<FocusPhase, string> = { work: 'Focus', short: 'Short break', long: 'Long break' };
