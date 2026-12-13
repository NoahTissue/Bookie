import { browser } from 'wxt/browser';
import { getSettings, imageKey, listCustomThemes, mergeSettings, settingsItem, type Settings } from '../../core/storage';
import { storage } from '#imports';
import type { Platform } from '../../core/types';
import { buildLmsPageCss, buildPolishCss, themeVars, varsToCss } from './css';
import { msUntilNextChange, resolveTheme, type Resolved } from './resolve';
import type { Theme } from './types';

const STYLE_ID = 'bookie-theme';
const DATA_URL = /^data:image\/(png|jpeg|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/;

export async function resolveBackgroundUrl(theme: Theme): Promise<string | null> {
  const src = theme.background?.src;
  if (!src) return null;
  if (src.startsWith('https://')) return src;
  if (src.startsWith('img:')) {
    const data = await storage.getItem<string>(imageKey(src.slice(4)));
    return data && DATA_URL.test(data) ? data : null;
  }
  return null;
}

/**
 * Applies the active theme to an LMS page (one <style> in the document) and to any
 * registered Shadow roots (token sheet). Reacts to storage changes, the OS color scheme
 * and, for schedules/rotation, a single timeout to the next boundary. No polling.
 */
export class ThemeEngine {
  private settings!: Settings;
  private custom: Theme[] = [];
  private resolved!: Resolved;
  private roots = new Set<HTMLStyleElement>();
  private suspended = false;
  private stopped = false;
  private generation = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private mql = matchMedia('(prefers-color-scheme: dark)');
  private cleanups: (() => void)[] = [];
  private listeners = new Set<(r: Resolved, s: Settings) => void>();

  constructor(private platform: Platform | null, private doc: Document = document) {}

  async start(): Promise<Resolved> {
    [this.settings, this.custom] = await Promise.all([getSettings(), listCustomThemes()]);
    await this.apply();
    if (this.stopped) return this.resolved;
    this.cleanups.push(
      settingsItem.watch((v) => {
        this.settings = mergeSettings(v);
        void this.apply();
      }),
    );
    const onStorage = (changes: Record<string, unknown>) => {
      if (Object.keys(changes).some((k) => k === 'themeIndex' || k.startsWith('theme:') || k.startsWith('img:'))) {
        void listCustomThemes().then((c) => {
          this.custom = c;
          void this.apply();
        });
      }
    };
    browser.storage.onChanged.addListener(onStorage);
    this.cleanups.push(() => browser.storage.onChanged.removeListener(onStorage));
    const onScheme = () => void this.apply();
    this.mql.addEventListener('change', onScheme);
    this.cleanups.push(() => this.mql.removeEventListener('change', onScheme));
    return this.resolved;
  }

  get current(): Resolved {
    return this.resolved;
  }

  get currentSettings(): Settings {
    return this.settings;
  }

  get customThemes(): Theme[] {
    return this.custom;
  }

  onChange(fn: (r: Resolved, s: Settings) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Register a Shadow root's token <style>; it is kept in sync with the theme. */
  registerRoot(style: HTMLStyleElement): () => void {
    this.roots.add(style);
    if (this.resolved) style.textContent = this.tokenCss();
    return () => this.roots.delete(style);
  }

  setPlatform(p: Platform): void {
    this.platform = p;
  }

  /** Re-apply (e.g. once <head> exists after a document_start injection). */
  refresh(): Promise<void> {
    return this.apply();
  }

  suspend(on: boolean): void {
    if (this.suspended === on) return;
    this.suspended = on;
    void this.apply();
  }

  stop(): void {
    this.stopped = true;
    this.cleanups.forEach((f) => f());
    this.cleanups = [];
    clearTimeout(this.timer);
    this.doc.getElementById(STYLE_ID)?.remove();
  }

  /** Token sheet for a Shadow root, for the current theme. */
  tokenCss(theme: Theme = this.resolved.theme): string {
    // color-scheme on the children too: the sidebar host's inline `all:initial` overrides :host.
    return `:host{${varsToCss(themeVars(theme))}--bk-motion:${this.settings.motion}}:host,:host>*{color-scheme:${theme.mode}}`;
  }

  private async apply(): Promise<void> {
    if (!this.settings || this.stopped) return; // suspend() may run before start() has loaded settings
    const generation = ++this.generation;
    const now = new Date();
    this.resolved = resolveTheme(this.settings, this.custom, now, this.mql.matches);
    const { theme } = this.resolved;
    for (const s of this.roots) s.textContent = this.tokenCss(theme);

    let css = '';
    if (!this.suspended && this.platform) {
      if (this.settings.themeLms) {
        const backgroundUrl = await resolveBackgroundUrl(theme);
        // A newer apply (or suspend/stop) happened while loading the image: it owns the page.
        if (generation !== this.generation || this.stopped) return;
        css = buildLmsPageCss(theme, this.platform, { backgroundUrl, polish: this.settings });
      } else {
        css = buildPolishCss(this.platform, this.settings, false);
      }
    }
    if (!css) {
      this.doc.getElementById(STYLE_ID)?.remove();
    } else {
      let el = this.doc.getElementById(STYLE_ID) as HTMLStyleElement | null;
      if (!el) {
        el = this.doc.createElement('style');
        el.id = STYLE_ID;
      }
      if (el.textContent !== css) el.textContent = css;
      el.dataset.bkLms = this.settings.themeLms ? this.platform ?? '' : '';
      // Last in <head> (or <html> at document_start) so it wins the cascade.
      const parent = this.doc.head ?? this.doc.documentElement;
      if (el.parentNode !== parent || el.nextSibling) parent.append(el);
    }

    clearTimeout(this.timer);
    const ms = msUntilNextChange(this.settings, now);
    if (ms !== null) this.timer = setTimeout(() => void this.apply(), Math.min(ms + 500, 2 ** 31 - 1));
    for (const fn of this.listeners) fn(this.resolved, this.settings);
  }
}
