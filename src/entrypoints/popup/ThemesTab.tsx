import { useState } from 'preact/hooks';
import type { Settings } from '../../core/storage';
import { useTheme } from '../../features/focus/controller';
import { BUILT_IN_THEMES } from '../../features/themes/presets';
import type { Theme, ThemeMode } from '../../features/themes/types';
import { openPage, PolishToggles, Segmented, ThemePreview } from '../../pages/components';

export function ThemesTab({ settings, custom, activeId, mode }: { settings: Settings; custom: Theme[]; activeId: string; mode: ThemeMode }) {
  const [section, setSection] = useState<'themes' | 'layout'>('themes');
  const [view, setView] = useState<ThemeMode>(mode);
  const themes = [...custom, ...BUILT_IN_THEMES].filter((t) => t.mode === view);
  const isPantone = (t: Theme) => t.id.startsWith('pantone-');
  const groups: [string, Theme[]][] = [
    ['Pantone Color Grid', themes.filter(isPantone)],
    ['Classics', themes.filter((t) => !isPantone(t))],
  ];
  const grid = (list: Theme[]) => (
    <ul class="grid shrink-0 grid-cols-2 gap-3">
      {list.map((t) => (
        <li key={t.id}>
          <button type="button" aria-pressed={t.id === activeId} aria-label={`Use ${t.name} theme`} onClick={() => void useTheme(t.id, custom, mode === 'dark')}
            class={`flex w-full cursor-pointer flex-col gap-1.5 rounded-card border bg-bk-surface p-1.5 text-left transition-transform active:scale-[.98] ${t.id === activeId ? 'border-bk-accent ring-1 ring-bk-accent' : 'border-bk-border hover:border-bk-muted'}`}>
            <ThemePreview theme={t} />
            <span class="truncate text-[13px] font-medium">{t.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      <div class="flex shrink-0 items-center justify-between gap-2">
        <Segmented<'themes' | 'layout'> label="Show" value={section} onChange={setSection} options={[{ id: 'themes', label: 'Themes' }, { id: 'layout', label: 'Layout' }]} />
        {section === 'themes' ? (
          <Segmented<ThemeMode> label="Theme brightness" value={view} onChange={setView} options={[{ id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }]} />
        ) : null}
      </div>
      {section === 'layout' ? (
        <section class="card shrink-0 gap-0 px-4 py-1" aria-label="Canvas layout">
          <PolishToggles settings={settings} />
        </section>
      ) : (
        <>
          {groups.map(([title, list]) => (list.length ? (
            <section key={title} class="flex shrink-0 flex-col gap-2" aria-label={title}>
              <h2 class="text-xs text-bk-muted">{title}</h2>
              {grid(list)}
            </section>
          ) : null))}
          <button type="button" class="btn shrink-0" data-variant="ghost" data-size="sm" onClick={() => openPage('options', 'themes')}>Make your own</button>
        </>
      )}
    </>
  );
}
