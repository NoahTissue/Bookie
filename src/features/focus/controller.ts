import { focusItem, getSettings, patchSettings, recordThemeUse } from '../../core/storage';
import { findTheme } from '../themes/presets';
import type { Theme } from '../themes/types';
import { advance, pause, reset, start } from './pomodoro';

/** Timer controls write state to storage; the background owns alarms, badge and notifications. */
export async function toggleTimer(now = Date.now()): Promise<boolean> {
  const [st, s] = await Promise.all([focusItem.getValue(), getSettings()]);
  const next = st.running ? pause(st, s.focus, now) : start(st, s.focus, now);
  await focusItem.setValue(next);
  return next.running;
}

export async function resetTimer(): Promise<void> {
  await focusItem.setValue(reset(await focusItem.getValue()));
}

export async function skipPhase(now = Date.now()): Promise<void> {
  const [st, s] = await Promise.all([focusItem.getValue(), getSettings()]);
  await focusItem.setValue(advance(st, s.focus, now, false));
}

/** Theme actions shared by the palette, popup and settings. */
export async function useTheme(id: string, custom: Theme[] = [], currentlyDark?: boolean): Promise<void> {
  const t = findTheme(id, custom);
  if (!t) return;
  const s = await getSettings();
  const dark = t.mode === 'dark';
  // If the pick wouldn't be visible right now (light theme while dark is on, or vice
  // versa), switch dark mode manually so the choice takes effect.
  const needsSwitch = currentlyDark === undefined ? s.darkMode !== 'system' && s.darkMode !== 'schedule' : currentlyDark !== dark;
  await patchSettings({
    ...(dark ? { darkThemeId: id } : { lightThemeId: id }),
    ...(needsSwitch ? { darkMode: dark ? 'dark' : 'light' } : {}),
    rotate: { ...s.rotate, enabled: false },
  });
  await recordThemeUse(id, t.name);
}

export async function toggleDarkMode(currentlyDark: boolean): Promise<void> {
  await patchSettings({ darkMode: currentlyDark ? 'light' : 'dark' });
}
