import { useEffect, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { platformFromHost } from '../../adapters/detect';
import { addCustomDomain, normalizeOrigin } from '../../core/domains';
import { isBuiltInHost } from '../../core/matches';
import { customDomainsItem, focusItem, lmsAccessItem, lmsTaskStateItem, personalTasksItem, snapshotsItem } from '../../core/storage';
import { toggleDarkMode } from '../../features/focus/controller';
import { mergeTasks } from '../../features/todo/aggregate';
import { Breathing } from '../../pages/Breathing';
import { BookieLogo, Icon, openPage, Tabs } from '../../pages/components';
import { useAppliedTheme, useCustomThemes, useItem, useNow, useSettings } from '../../pages/hooks';
import { LmsAccess } from '../../pages/LmsAccess';
import { FocusTab } from './FocusTab';
import { GradesTab } from './GradesTab';
import { lastPopupTab, POPUP_TABS, rememberPopupTab, type PopupTab } from './model';
import { MoreTab } from './MoreTab';
import { ThemesTab } from './ThemesTab';
import { TodayTab } from './TodayTab';

export function Popup() {
  const settings = useSettings();
  const custom = useCustomThemes();
  const { mode, theme } = useAppliedTheme(settings, custom);
  const snaps = useItem(snapshotsItem);
  const personal = useItem(personalTasksItem);
  const state = useItem(lmsTaskStateItem);
  const focus = useItem(focusItem);
  const lmsAccess = useItem(lmsAccessItem);
  const now = useNow(1000, !!focus?.running);
  const [tab, setTabState] = useState<PopupTab>(lastPopupTab);
  const [focusOpen, setFocusOpen] = useState(false);
  const setTab = (t: PopupTab) => { setTabState(t); setFocusOpen(false); rememberPopupTab(t); };
  const [breathing, setBreathing] = useState(false);
  if (!settings) return null;

  const tasks = mergeTasks(Object.values(snaps ?? {}), personal ?? [], state ?? {});
  const courses = Object.values(snaps ?? {}).flatMap((s) => s.courses);

  return (
    <main class="bk-popup flex flex-col gap-3 bg-bk-bg p-3.5">
      <header class="flex shrink-0 items-center gap-2">
        <h1 class="flex-1"><BookieLogo /></h1>
        <button type="button" class="btn" data-variant="ghost" data-size="icon-sm" data-f="streak" aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={() => void toggleDarkMode(mode === 'dark')}>
          <Icon name={mode === 'dark' ? 'sun' : 'moon'} />
        </button>
      </header>

      {lmsAccess && <SiteBanner />}

      <div class="shrink-0"><Tabs label="Bookie sections" tabs={[...POPUP_TABS]} value={tab} onChange={setTab} /></div>

      <div key={tab + focusOpen} class="bk-view -mx-3.5 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-3.5 py-0.5 *:shrink-0" role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {lmsAccess === false && tab !== 'more' && <LmsAccess allowed={false} />}
        {tab === 'today' ? <TodayTab tasks={tasks} courses={courses} settings={settings} mode={mode} now={now} />
          : tab === 'grades' ? <GradesTab courses={courses} settings={settings} mode={mode} />
          : tab === 'themes' ? <ThemesTab settings={settings} custom={custom} activeId={theme.id} mode={mode} />
          : focusOpen && focus ? (
            <>
              <button type="button" class="btn self-start" data-variant="ghost" data-size="sm" onClick={() => setFocusOpen(false)}><Icon name="chevron-left" size={14} />More</button>
              <FocusTab settings={settings} focus={focus} now={now} onBreathe={() => setBreathing(true)} />
            </>
          ) : <MoreTab settings={settings} focus={focus} now={now} onFocus={() => setFocusOpen(true)} onBreathe={() => setBreathing(true)} />}
      </div>


      <footer class="flex shrink-0 items-center justify-between text-xs text-bk-muted">
        <span><kbd class="kbd">Ctrl</kbd> <kbd class="kbd">K</kbd> in Canvas searches your classes</span>
        <button type="button" class="btn" data-variant="ghost" data-size="sm" onClick={() => openPage('options')}><Icon name="settings" size={14} />Settings</button>
      </footer>

      {breathing ? <Breathing opts={settings.breathing} onClose={() => setBreathing(false)} /> : null}
    </main>
  );
}

/** Offers to enable Bookie on the current tab when it's a school site Bookie can't reach yet. */
function SiteBanner() {
  const domains = useItem(customDomainsItem);
  const [tab, setTab] = useState<{ id?: number; origin: string } | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    void browser.tabs.query({ active: true, currentWindow: true }).then(([t]) => {
      const origin = t?.url ? normalizeOrigin(t.url) : null;
      if (origin) setTab({ id: t?.id, origin });
    });
  }, []);
  if (!tab || !domains) return null;
  const host = new URL(tab.origin).hostname;
  if (isBuiltInHost(host) || domains.some((d) => d.origin === tab.origin)) return null;
  const guess = platformFromHost(host);
  const looksLms = guess || /\b(lms|learn|canvas|moodle|d2l|bb|elearning|courses?)\b/.test(host);
  if (!looksLms) return null;
  return (
    <div class="card shrink-0 gap-2 p-3">
      <div class="flex items-center gap-2"><Icon name="globe" /><strong class="truncate">{host}</strong></div>
      <p class="text-xs text-bk-muted">Bookie isn’t running here yet. Allow it on this site only to add themes, the sidebar and your due dates.</p>
      {error ? <p class="text-xs text-bk-danger">{error}</p> : null}
      <button type="button" class="btn" data-size="sm" onClick={async () => {
        try {
          await addCustomDomain(tab.origin, guess ?? 'auto');
          if (tab.id) await browser.tabs.reload(tab.id);
          window.close();
        } catch (e) {
          setError((e as Error).message);
        }
      }}>Use Bookie on {host}</button>
    </div>
  );
}
