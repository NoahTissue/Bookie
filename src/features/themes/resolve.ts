import type { Settings } from '../../core/storage';
import { hhmmToMinutes } from '../../core/util';
import { BUILT_IN_THEMES, DEFAULT_DARK, DEFAULT_LIGHT, findTheme } from './presets';
import type { Theme, ThemeMode } from './types';

/** Whether dark mode is in effect at `now`. */
export function isDark(s: Pick<Settings, 'darkMode' | 'darkFrom' | 'darkTo'>, now: Date, systemDark: boolean): boolean {
  switch (s.darkMode) {
    case 'dark':
      return true;
    case 'light':
      return false;
    case 'system':
      return systemDark;
    case 'schedule': {
      const m = now.getHours() * 60 + now.getMinutes();
      const from = hhmmToMinutes(s.darkFrom);
      const to = hhmmToMinutes(s.darkTo);
      if (from === to) return false;
      return from < to ? m >= from && m < to : m >= from || m < to;
    }
  }
}

const PERIOD_MS = { hour: 3_600_000, day: 86_400_000, week: 604_800_000 } as const;

/** Index into the rotation pool for `now`. Uses local time so a "day" flips at local midnight. */
export function rotationIndex(every: keyof typeof PERIOD_MS, now: Date, poolSize: number): number {
  if (poolSize <= 0) return 0;
  const localMs = now.getTime() - now.getTimezoneOffset() * 60_000;
  // Weeks start on Monday: epoch day 0 was a Thursday, shift by 3 days.
  const offset = every === 'week' ? 3 * PERIOD_MS.day : 0;
  return Math.floor((localMs + offset) / PERIOD_MS[every]) % poolSize;
}

export interface Resolved { theme: Theme; mode: ThemeMode }

export function resolveTheme(s: Settings, custom: Theme[], now: Date, systemDark: boolean): Resolved {
  const mode: ThemeMode = isDark(s, now, systemDark) ? 'dark' : 'light';
  if (s.rotate.enabled) {
    const pool = s.rotate.themeIds
      .map((id) => findTheme(id, custom))
      .filter((t): t is Theme => !!t && t.mode === mode);
    if (pool.length) return { theme: pool[rotationIndex(s.rotate.every, now, pool.length)]!, mode };
  }
  const id = mode === 'dark' ? s.darkThemeId : s.lightThemeId;
  const found = findTheme(id, custom);
  const fallback = mode === 'dark' ? DEFAULT_DARK : DEFAULT_LIGHT;
  return { theme: found ?? fallback, mode };
}

/**
 * Milliseconds until the resolved theme could next change because of the clock
 * (schedule boundary or rotation period), or null if only user action changes it.
 * Lets callers set a single timeout instead of polling.
 */
export function msUntilNextChange(s: Settings, now: Date): number | null {
  const candidates: number[] = [];
  if (s.darkMode === 'schedule') {
    const m = now.getHours() * 60 + now.getMinutes();
    for (const b of [hhmmToMinutes(s.darkFrom), hhmmToMinutes(s.darkTo)]) {
      let diff = b - m;
      if (diff <= 0) diff += 1440;
      candidates.push(diff * 60_000 - now.getSeconds() * 1000 - now.getMilliseconds());
    }
  }
  if (s.rotate.enabled && s.rotate.themeIds.length > 1) {
    const localMs = now.getTime() - now.getTimezoneOffset() * 60_000;
    const offset = s.rotate.every === 'week' ? 3 * PERIOD_MS.day : 0;
    const p = PERIOD_MS[s.rotate.every];
    candidates.push(p - ((localMs + offset) % p));
  }
  return candidates.length ? Math.max(1000, Math.min(...candidates)) : null;
}

export const ALL_BUILT_INS = BUILT_IN_THEMES;
