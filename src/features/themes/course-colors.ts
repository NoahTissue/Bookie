import type { ThemeMode } from './types';

/** The 8 course slots from DESIGN.md. Each course gets a stable slot from its key (or the
 * user's pick): `dot` marks the course beside its code, `bg`/`ink` paint planner time blocks. */
export interface CourseSlot {
  name: string;
  light: { bg: string; ink: string };
  dark: { bg: string; ink: string };
  dot: string;
}

export const COURSE_SLOTS: CourseSlot[] = [
  { name: 'Indigo', light: { bg: '#E6DFFF', ink: '#3B28A8' }, dark: { bg: 'rgba(139,92,246,0.20)', ink: '#C4B5FD' }, dot: '#5B46E5' },
  { name: 'Sky', light: { bg: '#D4ECFF', ink: '#075985' }, dark: { bg: 'rgba(56,189,248,0.18)', ink: '#7DD3FC' }, dot: '#0284C7' },
  { name: 'Mint', light: { bg: '#CEF4DC', ink: '#166534' }, dark: { bg: 'rgba(34,197,94,0.18)', ink: '#86EFAC' }, dot: '#16A34A' },
  { name: 'Peach', light: { bg: '#FFE4CE', ink: '#9A3412' }, dark: { bg: 'rgba(255,138,76,0.20)', ink: '#FDBA74' }, dot: '#FF5C39' },
  { name: 'Rose', light: { bg: '#FFD6E7', ink: '#9D174D' }, dark: { bg: 'rgba(236,72,153,0.18)', ink: '#F9A8D4' }, dot: '#EC4899' },
  { name: 'Yellow', light: { bg: '#FFF1B8', ink: '#713F12' }, dark: { bg: 'rgba(250,204,21,0.18)', ink: '#FDE047' }, dot: '#EAB308' },
  { name: 'Teal', light: { bg: '#CCF5EE', ink: '#115E59' }, dark: { bg: 'rgba(20,184,166,0.18)', ink: '#5EEAD4' }, dot: '#0D9488' },
  { name: 'Violet', light: { bg: '#F3E8FF', ink: '#6B21A8' }, dark: { bg: 'rgba(192,132,252,0.18)', ink: '#D8B4FE' }, dot: '#9333EA' },
];

/** Stable slot for a course key, unless the user picked one (`color` = slot index as string). */
export function courseSlot(courseKey: string | undefined, picked?: string): number {
  if (picked !== undefined && /^[0-7]$/.test(picked)) return Number(picked);
  if (!courseKey) return 0;
  let h = 0;
  for (let i = 0; i < courseKey.length; i++) h = (h * 31 + courseKey.charCodeAt(i)) | 0;
  return Math.abs(h) % COURSE_SLOTS.length;
}

export function slotColors(slot: number, mode: ThemeMode) {
  const s = COURSE_SLOTS[slot % COURSE_SLOTS.length]!;
  return { ...(mode === 'dark' ? s.dark : s.light), dot: s.dot };
}

/** CSS custom properties for a course dot and time block: `--c-dot`, `--c-bg`, `--c-ink`. */
export function slotStyle(slot: number, mode: ThemeMode): string {
  const c = slotColors(slot, mode);
  return `--c-bg:${c.bg};--c-ink:${c.ink};--c-dot:${c.dot}`;
}
