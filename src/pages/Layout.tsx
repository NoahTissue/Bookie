import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { toggleDarkMode } from '../features/focus/controller';
import type { IconName } from '../ui/icons';
import { BookieLogo, Icon, openPage } from './components';

export interface NavItem<T extends string> { id: T; label: string; icon: IconName }

export function useHashRoute<T extends string>(ids: readonly T[], fallback: T): [T, (t: T) => void] {
  const read = () => {
    const h = location.hash.slice(1).split('/')[0] as T;
    return ids.includes(h) ? h : fallback;
  };
  const [route, setRoute] = useState<T>(read);
  useEffect(() => {
    const on = () => setRoute(read());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return [route, (t: T) => (location.hash = t)];
}

/** Ctrl/Cmd+K opens the same vanilla palette the LMS pages use, lazy-loaded on first use. */
function usePalette(getCommands: () => Promise<import('../features/palette/palette').Command[]>) {
  useEffect(() => {
    let palette: Promise<{ toggle(): void }> | null = null;
    const create = async () => {
      const [{ Palette }, { SHADOW_BASE_CSS, PALETTE_CSS }, { themeVars }, { DEFAULT_LIGHT }] = await Promise.all([
        import('../features/palette/palette'),
        import('../ui/palette-css'),
        import('../features/themes/css'),
        import('../features/themes/presets'),
      ]);
      const host = document.createElement('bookie-palette');
      const root = host.attachShadow({ mode: 'open' });
      const tokens = document.createElement('style');
      const sync = () => {
        // Mirror the page's live tokens into the palette's shadow root.
        const cs = getComputedStyle(document.documentElement);
        const vars = Object.keys(themeVars(DEFAULT_LIGHT)).map((k) => `${k}:${cs.getPropertyValue(k)};`).join('');
        tokens.textContent = `:host{${vars}}`;
      };
      sync();
      new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] });
      const base = document.createElement('style');
      base.textContent = SHADOW_BASE_CSS + PALETTE_CSS;
      root.append(base, tokens);
      document.body.append(host);
      return new Palette(root, getCommands);
    };
    const on = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key?.toLowerCase() !== 'k') return;
      e.preventDefault();
      void (palette ??= create()).then((p) => p.toggle());
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, []);
}

export function Layout<T extends string>({ title, nav, route, onRoute, dark, children, commands, wide }: {
  title: string;
  nav: NavItem<T>[];
  route: T;
  onRoute: (t: T) => void;
  dark: boolean;
  children: ComponentChildren;
  commands: () => Promise<import('../features/palette/palette').Command[]>;
  /** Seven day columns need more room than a reading column. */
  wide?: boolean;
}) {
  usePalette(commands);
  return (
    <div class="min-h-[var(--bk-viewport-height)] bg-bk-bg text-bk-text md:grid md:grid-cols-[220px_minmax(0,1fr)]">
      <aside class="border-b border-bk-border bg-bk-surface p-3 md:sticky md:top-0 md:h-[var(--bk-viewport-height)] md:overflow-y-auto md:border-r md:border-b-0">
        <div class="mb-4 flex items-center gap-2 px-2 pt-1">
          <BookieLogo />
          <span class="bk-wordmark text-base">Bookie</span>
          <span class="ml-auto text-xs text-bk-muted">{title}</span>
        </div>
        <nav class="flex gap-1 overflow-x-auto md:flex-col" aria-label={title}>
          {nav.map((n) => (
            <a
              key={n.id} href={`#${n.id}`} aria-current={route === n.id ? 'page' : undefined}
              onClick={(e) => { e.preventDefault(); onRoute(n.id); }}
              data-f={title === 'Settings' ? undefined : n.id}
              class={`flex h-10 items-center gap-2 rounded-md px-3 font-medium whitespace-nowrap transition-colors ${route === n.id ? 'bg-bk-surface-2 text-bk-text [&_svg]:text-bk-accent' : 'text-bk-muted hover:bg-bk-surface-2 hover:text-bk-text'}`}
            >
              <Icon name={n.icon} />{n.label}
            </a>
          ))}
        </nav>
        <div class="mt-4 hidden flex-col gap-1 border-t border-bk-border pt-3 md:flex">
          <button type="button" class="btn justify-start" data-variant="ghost" data-size="sm" onClick={() => void toggleDarkMode(dark)}>
            <Icon name={dark ? 'sun' : 'moon'} />{dark ? 'Light mode' : 'Dark mode'}
          </button>
          <button type="button" class="btn justify-start" data-variant="ghost" data-size="sm" onClick={() => openPage(title === 'Settings' ? 'planner' : 'options')}>
            <Icon name={title === 'Settings' ? 'layout-dashboard' : 'settings'} />{title === 'Settings' ? 'Planner' : 'Settings'}
          </button>
          <p class="px-2 pt-2 text-xs text-bk-muted"><span class="kbd">Ctrl</span> <span class="kbd">K</span> commands</p>
        </div>
      </aside>
      <main key={route} class={`bk-view mx-auto w-full p-4 md:p-8 ${wide ? 'max-w-[1280px]' : 'max-w-[960px]'}`}>{children}</main>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ComponentChildren }) {
  return (
    <header class="mb-6 flex flex-wrap items-end gap-3">
      <div class="min-w-0 flex-1">
        <h1 class="text-[20px] tracking-[-0.3px]">{title}</h1>
        {description ? <p class="mt-1 max-w-[70ch] text-bk-muted">{description}</p> : null}
      </div>
      {actions}
    </header>
  );
}
