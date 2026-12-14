import { patchSettings, type DarkModeSetting, type Settings } from '../../core/storage';
import { useTheme } from '../../features/focus/controller';
import { BUILT_IN_THEMES } from '../../features/themes/presets';
import type { Theme, ThemeMode } from '../../features/themes/types';
import { Icon, openPage, PolishToggles, Segmented, ThemeTile } from '../../pages/components';

const MODES: { id: DarkModeSetting; label: string; icon: 'sun' | 'moon' | 'sun-moon' }[] = [
  { id: 'light', label: 'Light', icon: 'sun' }, { id: 'dark', label: 'Dark', icon: 'moon' }, { id: 'system', label: 'Auto', icon: 'sun-moon' },
];

export function ThemesTab({ settings, custom, activeId, mode }: { settings: Settings; custom: Theme[]; activeId: string; mode: ThemeMode }) {
  const themes = [...custom, ...BUILT_IN_THEMES].filter((t) => t.mode === mode);
  const pick = (t: Theme) => void useTheme(t.id, custom, mode === 'dark');
  const grid = (title: string, list: Theme[]) => (list.length ? (
    <section class="flex shrink-0 flex-col" aria-label={title}>
      <h2 class="bk-eyebrow">{title}</h2>
      <div class="bk-tiles">{list.map((t) => <ThemeTile key={t.id} theme={t} active={t.id === activeId} onPick={() => pick(t)} />)}</div>
    </section>
  ) : null);
  return (
    <>
      <Segmented<DarkModeSetting> class="lg shrink-0" label="Brightness" value={settings.darkMode} options={MODES} onChange={(v) => void patchSettings({ darkMode: v })} />
      {grid('Scenes', themes.filter((t) => t.art))}
      {grid('Colors', themes.filter((t) => !t.art))}
      <details class="bk-group shrink-0 py-0">
        <summary class="flex min-h-12 cursor-pointer list-none items-center gap-2 font-semibold"><Icon name="layout-dashboard" />Canvas dashboard<span class="ml-auto text-xs font-normal text-bk-muted">Layout</span></summary>
        <div class="pb-2"><PolishToggles settings={settings} /></div>
      </details>
      <button type="button" class="btn shrink-0" data-variant="ghost" data-size="sm" onClick={() => openPage('options', 'themes')}><Icon name="sparkles" size={14} />Make your own</button>
    </>
  );
}
