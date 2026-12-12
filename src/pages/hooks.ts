import { useEffect, useLayoutEffect, useState } from 'preact/hooks';
import type { WxtStorageItem } from 'wxt/utils/storage';
import { listCustomThemes, mergeSettings, settingsItem, type Settings } from '../core/storage';
import { basecoatVars, themeVars } from '../features/themes/css';
import { resolveTheme, type Resolved } from '../features/themes/resolve';
import { DEFAULT_LIGHT } from '../features/themes/presets';
import type { Theme } from '../features/themes/types';
import { browser } from 'wxt/browser';

/** Live value of a WXT storage item (updates from any context). */
export function useItem<T>(item: WxtStorageItem<T, Record<string, unknown>>): T | undefined {
  const [v, setV] = useState<T | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void item.getValue().then((x) => alive && setV(x));
    const off = item.watch((x) => setV(x));
    return () => {
      alive = false;
      off();
    };
  }, [item]);
  return v;
}

export function useSettings(): Settings | undefined {
  const raw = useItem(settingsItem);
  return raw ? mergeSettings(raw) : undefined;
}

export function useCustomThemes(): Theme[] {
  const [list, setList] = useState<Theme[]>([]);
  useEffect(() => {
    const load = () => void listCustomThemes().then(setList);
    load();
    const on = (changes: Record<string, unknown>) => {
      if (Object.keys(changes).some((k) => k === 'themeIndex' || k.startsWith('theme:'))) load();
    };
    browser.storage.onChanged.addListener(on);
    return () => browser.storage.onChanged.removeListener(on);
  }, []);
  return list;
}

/**
 * Applies the resolved theme to the extension page: Bookie tokens, Basecoat tokens and
 * `html.dark`. Returns the resolved theme for components that need it.
 */
export function useAppliedTheme(settings: Settings | undefined, custom: Theme[]): Resolved {
  const [systemDark, setSystemDark] = useState(() => matchMedia('(prefers-color-scheme: dark)').matches);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const mql = matchMedia('(prefers-color-scheme: dark)');
    const on = () => setSystemDark(mql.matches);
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, []);
  const resolved = settings
    ? resolveTheme(settings, custom, new Date(), systemDark)
    : { theme: DEFAULT_LIGHT, mode: 'light' as const };
  const motion = settings?.motion;
  useLayoutEffect(() => {
    document.documentElement.style.setProperty('--bk-motion', motion ?? 'none');
  }, [motion]);
  useLayoutEffect(() => {
    // Until settings load, `resolved` is a placeholder: keep what theme-boot.js painted.
    if (!settings) return;
    const root = document.documentElement;
    const vars = { ...themeVars(resolved.theme), ...basecoatVars(resolved.theme) };
    for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
    root.style.removeProperty('background-color');
    root.classList.toggle('dark', resolved.mode === 'dark');
    root.style.colorScheme = resolved.mode;
    localStorage.setItem('bk-theme', JSON.stringify({ mode: resolved.mode, vars }));
  }, [!!settings, resolved.theme, resolved.mode, tick]);
  // Re-resolve at the top of each hour for schedules/rotation while the page stays open.
  useEffect(() => {
    const ms = 3_600_000 - (Date.now() % 3_600_000);
    const t = setTimeout(() => setTick((x) => x + 1), ms);
    return () => clearTimeout(t);
  }, [tick]);
  return resolved;
}

export function useNow(intervalMs: number, active = true): number {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) return;
    let t: ReturnType<typeof setTimeout>;
    const loop = () => {
      setNow(Date.now());
      t = setTimeout(loop, intervalMs - (Date.now() % intervalMs) + 5);
    };
    t = setTimeout(loop, intervalMs - (Date.now() % intervalMs) + 5);
    return () => clearTimeout(t);
  }, [intervalMs, active]);
  return now;
}
