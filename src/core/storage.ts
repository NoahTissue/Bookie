import { storage } from '#imports';
import type { LmsSnapshot, PastTerm, CurrentCourseCredit, StudyBlock, Task, Platform } from './types';
import type { Theme } from '../features/themes/types';

// ------------------------------------------------------------------ settings (sync)

export type DarkModeSetting = 'light' | 'dark' | 'system' | 'schedule';
export type GridColumns = 'auto' | 2 | 3 | 4;
export type CardDensity = 'compact' | 'comfortable' | 'spacious';
export type CardColorMode = 'accent' | 'tinted' | 'minimal';
export const MOTION_STYLES = ['slide', 'pop', 'none'] as const;
export const LAUNCHER_VISIBILITY = { visible: 'Always show', hover: 'Show on hover', hidden: 'Hidden' } as const;
export const APP_ICONS = { halftone: 'Halftone', peek: 'Peek' } as const;
export type AppIcon = keyof typeof APP_ICONS;

/** The icon file for a choice. Halftone is the manifest default (public/icon/<size>.png). */
export function appIconPath(icon: AppIcon, size: 16 | 32 | 48 | 128): string {
  return icon === 'peek' ? `/icon/peek-${size}.png` : `/icon/${size}.png`;
}

export interface Settings {
  lightThemeId: string;
  darkThemeId: string;
  darkMode: DarkModeSetting;
  /** HH:MM local; dark between `darkFrom` and `darkTo` (may wrap midnight). */
  darkFrom: string;
  darkTo: string;
  rotate: { enabled: boolean; every: 'hour' | 'day' | 'week'; themeIds: string[] };
  /** Turn off theming on LMS pages while keeping the sidebar and palette. */
  themeLms: boolean;
  motion: (typeof MOTION_STYLES)[number];
  launcherVisibility: keyof typeof LAUNCHER_VISIBILITY;
  /** Toolbar icon and the logo on the Bookie button. */
  appIcon: AppIcon;
  showGradeBadges: boolean;
  /** Canvas layout polish (see buildPolishCss). */
  modernCards: boolean;
  hideNativeTodo: boolean;
  compactNav: boolean;
  /** Canvas dashboard layout. 'auto', 'comfortable' and 'accent' leave Canvas as it is. */
  gridColumns: GridColumns;
  cardDensity: CardDensity;
  cardColorMode: CardColorMode;
  hideCardFooter: boolean;
  hideUngradedCards: boolean;
  /** Show calendar events alongside assignments in to-do lists. */
  showEvents: boolean;
  /** Canvas: search every assignment, discussion, page, file and quiz in all your classes from the command bar. */
  classSearch: boolean;
  /** Canvas: preview pages, assignments and files in place (hover a link, or Space on it). */
  peek: boolean;
  /** Canvas: flag what teachers added to a class since you last looked. */
  whatsNew: boolean;
  gradeGoal: number;
  focus: { work: number; short: number; long: number; longEvery: number; autoStart: boolean; notify: boolean };
  breathing: { seconds: number; inhale: number; hold: number; exhale: number };
  musicUrl: string;
  quotes: string[];
  /** courseKey → cosmetic overrides shown on LMS course cards */
  courseStyle: Record<string, { nickname?: string; color?: string }>;
}

export const DEFAULT_QUOTES = [
  'Small steps every day.',
  'Done is better than perfect.',
  'You don’t have to see the whole staircase, just take the first step. — Martin Luther King Jr.',
  'The secret of getting ahead is getting started. — Mark Twain',
  'Focus on the next 25 minutes.',
];

export const DEFAULT_SETTINGS: Settings = {
  lightThemeId: 'notion-vivid',
  darkThemeId: 'notion-night',
  darkMode: 'system',
  darkFrom: '20:00',
  darkTo: '07:00',
  rotate: { enabled: false, every: 'day', themeIds: [] },
  themeLms: true,
  motion: 'slide',
  launcherVisibility: 'visible',
  appIcon: 'halftone',
  showGradeBadges: true,
  modernCards: true,
  hideNativeTodo: false,
  compactNav: false,
  gridColumns: 'auto',
  cardDensity: 'comfortable',
  cardColorMode: 'accent',
  hideCardFooter: false,
  hideUngradedCards: false,
  showEvents: true,
  classSearch: true,
  peek: true,
  whatsNew: true,
  gradeGoal: 90,
  focus: { work: 25, short: 5, long: 15, longEvery: 4, autoStart: false, notify: false },
  breathing: { seconds: 60, inhale: 4, hold: 4, exhale: 6 },
  musicUrl: '',
  quotes: DEFAULT_QUOTES,
  courseStyle: {},
};

export const settingsItem = storage.defineItem<Settings>('sync:settings', {
  fallback: DEFAULT_SETTINGS,
});

/** Settings merged over defaults so new fields appear after upgrades. */
export async function getSettings(): Promise<Settings> {
  return mergeSettings(await settingsItem.getValue());
}

type StoredSettings = Partial<Settings> & {
  showSidebarLauncher?: boolean;
  launcherSize?: string;
  launcherColor?: string;
  showLauncherTaskCount?: boolean;
  /** Removed: the Bookie button is always the eyes now. */
  launcherStyle?: string;
};

export function mergeSettings(s: StoredSettings | null | undefined): Settings {
  const { showSidebarLauncher, launcherSize, launcherColor, showLauncherTaskCount, launcherStyle: _style, ...v } = s ?? {};
  const { launcherVisibility } = v;
  const defaultVisibility = showSidebarLauncher === false ? 'hidden' : DEFAULT_SETTINGS.launcherVisibility;
  return {
    ...DEFAULT_SETTINGS,
    ...v,
    motion: MOTION_STYLES.includes(v.motion!) ? v.motion! : DEFAULT_SETTINGS.motion,
    launcherVisibility: typeof launcherVisibility === 'string' && Object.hasOwn(LAUNCHER_VISIBILITY, launcherVisibility)
      ? launcherVisibility : defaultVisibility,
    appIcon: typeof v.appIcon === 'string' && Object.hasOwn(APP_ICONS, v.appIcon) ? v.appIcon : DEFAULT_SETTINGS.appIcon,
    rotate: { ...DEFAULT_SETTINGS.rotate, ...v.rotate },
    focus: { ...DEFAULT_SETTINGS.focus, ...v.focus },
    breathing: { ...DEFAULT_SETTINGS.breathing, ...v.breathing },
    courseStyle: { ...v.courseStyle },
  };
}

export async function patchSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await settingsItem.setValue(next);
  return next;
}

// ------------------------------------------------------------------ themes (sync, local fallback)

/** Custom themes are stored one per sync key so a single theme can't hit the 8 KB item limit
 * for the others. The index lists ids in order. If sync is full, themes fall back to local. */
export const themeIndexItem = storage.defineItem<string[]>('sync:themeIndex', { fallback: [] });

export async function listCustomThemes(): Promise<Theme[]> {
  const ids = await themeIndexItem.getValue();
  if (!ids.length) return [];
  const keys = ids.flatMap((id) => [`sync:theme:${id}` as const, `local:theme:${id}` as const]);
  const got = await storage.getItems(keys);
  const byKey = new Map(got.map((g) => [g.key, g.value as Theme | null]));
  return ids
    .map((id) => byKey.get(`sync:theme:${id}`) ?? byKey.get(`local:theme:${id}`))
    .filter((t): t is Theme => !!t);
}

export async function saveCustomTheme(theme: Theme): Promise<void> {
  const ids = await themeIndexItem.getValue();
  try {
    await storage.setItem(`sync:theme:${theme.id}`, theme);
    await storage.removeItem(`local:theme:${theme.id}`);
  } catch {
    await storage.setItem(`local:theme:${theme.id}`, theme);
  }
  if (!ids.includes(theme.id)) await themeIndexItem.setValue([...ids, theme.id]);
}

export async function deleteCustomTheme(id: string): Promise<void> {
  const ids = await themeIndexItem.getValue();
  await themeIndexItem.setValue(ids.filter((x) => x !== id));
  await storage.removeItems([`sync:theme:${id}`, `local:theme:${id}`, `local:img:${id}`]);
}

export interface ThemeHistoryEntry { id: string; name: string; at: number }
/** Every theme the user has applied, newest first. Kept in local (no practical size limit). */
export const themeHistoryItem = storage.defineItem<ThemeHistoryEntry[]>('local:themeHistory', { fallback: [] });

export async function recordThemeUse(id: string, name: string, now = Date.now()): Promise<void> {
  const hist = await themeHistoryItem.getValue();
  if (hist[0]?.id === id) return;
  await themeHistoryItem.setValue([{ id, name, at: now }, ...hist].slice(0, 2000));
}

/** Uploaded background images (data URLs) — too large for sync. */
export const imageKey = (themeId: string) => `local:img:${themeId}` as const;

// ------------------------------------------------------------------ data (local)

export const personalTasksItem = storage.defineItem<Task[]>('local:tasks', { fallback: [] });

/** Local completion state for LMS items, keyed by task id. Never sent to the LMS. */
export interface LmsTaskState { done: boolean; doneAt?: number; subtasks?: Task['subtasks'] }
export const lmsTaskStateItem = storage.defineItem<Record<string, LmsTaskState>>('local:lmsTaskState', {
  fallback: {},
});

/** Completed-task counts per local date (YYYY-MM-DD) for the streak. */
export const completionLogItem = storage.defineItem<Record<string, number>>('local:completionLog', {
  fallback: {},
});

export const plannerItem = storage.defineItem<StudyBlock[]>('local:planner', { fallback: [] });

/** origin → snapshot */
export const snapshotsItem = storage.defineItem<Record<string, LmsSnapshot>>('local:snapshots', {
  fallback: {},
});

/** A class's searchable contents (module items, pages, files, assignments), per course key. */
export interface ClassItem {
  /** `kind:contentId`, so a file listed in a module and in Files is one result. */
  id: string;
  title: string;
  kind: 'page' | 'file' | 'assignment' | 'discussion' | 'quiz' | 'link' | 'tool';
  url: string;
  /** The module it sits in, when it came from Modules. */
  module?: string;
}
export const classIndexItem = storage.defineItem<Record<string, { at: number; items: ClassItem[] }>>('local:classIndex', { fallback: {} });

/** What's New: per course key, item id → 0 once known or opened, else the time Bookie first saw it. */
export const newItemsItem = storage.defineItem<Record<string, Record<string, number>>>('local:newItems', { fallback: {} });

/** The sidebar section that was open last. */
export const sidebarTabItem = storage.defineItem<string>('local:sidebarTab', { fallback: 'themes' });

/** Set once the welcome flow has been finished or skipped. */
export const onboardedItem = storage.defineItem<boolean>('local:onboarded', { fallback: false });

/** Consent applies to this browser profile and is never carried over by sync or backups. */
export const lmsAccessItem = storage.defineItem<boolean>('local:lmsAccess', { fallback: false });

export async function saveSnapshot(snap: LmsSnapshot): Promise<void> {
  const all = await snapshotsItem.getValue();
  await snapshotsItem.setValue({ ...all, [snap.origin]: snap });
}

export const pastTermsItem = storage.defineItem<PastTerm[]>('local:pastTerms', { fallback: [] });
export const creditsItem = storage.defineItem<Record<string, CurrentCourseCredit>>('local:credits', {
  fallback: {},
});

/** courseKey → itemId → hypothetical score */
export const whatIfItem = storage.defineItem<Record<string, Record<string, number | null>>>('local:whatIf', {
  fallback: {},
});

/** Course grade % snapshots over time, for trend sparklines. courseKey → [t, pct][] */
export const gradeHistoryItem = storage.defineItem<Record<string, [number, number][]>>('local:gradeHistory', {
  fallback: {},
});

export async function recordGrades(points: { key: string; pct: number }[], now = Date.now()) {
  if (!points.length) return;
  const hist = await gradeHistoryItem.getValue();
  let changed = false;
  for (const { key, pct } of points) {
    const series = hist[key] ?? [];
    const last = series[series.length - 1];
    // One point per day, and only when it changed.
    if (last && (Math.abs(last[1] - pct) < 0.01 || now - last[0] < 6 * 3600_000)) continue;
    hist[key] = [...series, [now, pct] as [number, number]].slice(-120);
    changed = true;
  }
  if (changed) await gradeHistoryItem.setValue(hist);
}

// ------------------------------------------------------------------ custom domains (sync)

export interface CustomDomain { origin: string; platform: Platform | 'auto' }
export const customDomainsItem = storage.defineItem<CustomDomain[]>('sync:customDomains', { fallback: [] });

// ------------------------------------------------------------------ focus runtime (local)

export type FocusPhase = 'work' | 'short' | 'long';
export interface FocusState {
  phase: FocusPhase;
  running: boolean;
  /** Epoch ms when the current phase ends (running) */
  endsAt?: number;
  /** Remaining ms when paused */
  remaining?: number;
  /** Completed work sessions in the current cycle */
  cycle: number;
  /** Completed work sessions today, keyed by date */
  today: { date: string; count: number };
}

export const focusItem = storage.defineItem<FocusState>('local:focus', {
  fallback: { phase: 'work', running: false, cycle: 0, today: { date: '', count: 0 } },
});
