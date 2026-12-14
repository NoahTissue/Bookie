import type { ComponentChildren } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { lmsAccessItem, onboardedItem, patchSettings, type DarkModeSetting, type Settings } from '../../core/storage';
import { useTheme } from '../../features/focus/controller';
import { COURSE_SLOTS } from '../../features/themes/course-colors';
import { BUILT_IN_THEMES } from '../../features/themes/presets';
import type { Theme } from '../../features/themes/types';
import { Icon, Segmented, ThemeTile } from '../../pages/components';
import { useAppliedTheme, useCustomThemes, useItem, useSettings } from '../../pages/hooks';
import { STEPS, type StepId } from './steps';

const MODES: { id: DarkModeSetting; label: string; icon: 'sun' | 'moon' | 'sun-moon' }[] = [
  { id: 'light', label: 'Light', icon: 'sun' }, { id: 'dark', label: 'Dark', icon: 'moon' }, { id: 'system', label: 'Auto', icon: 'sun-moon' },
];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** First run: a theme, the Canvas dashboard, the two superpowers, access, done. Four words a step. */
export function Welcome() {
  const settings = useSettings();
  const custom = useCustomThemes();
  const { mode, theme } = useAppliedTheme(settings, custom);
  const access = useItem(lmsAccessItem);
  const [at, setAt] = useState(0);
  const [dir, setDir] = useState<1 | -1>(1);
  const stage = useRef<HTMLDivElement>(null);
  const step = STEPS[at]!;

  // A ref, not the render's `at`: a quick second key press must see the step the first one chose.
  const atRef = useRef(0);
  atRef.current = at;
  const go = (next: number) => {
    const from = atRef.current;
    if (next < 0 || next >= STEPS.length || next === from) return;
    atRef.current = next;
    setDir(next > from ? 1 : -1);
    setAt(next);
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea, select')) return;
      if (e.key === 'ArrowRight') go(atRef.current + 1);
      else if (e.key === 'ArrowLeft') go(atRef.current - 1);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => {
    if (step.id === 'done') void onboardedItem.setValue(true);
    const el = stage.current;
    if (!el || reduced()) return;
    el.animate([{ opacity: 0, transform: `translateX(${dir * 48}px) scale(.98)`, filter: 'blur(6px)' }, { opacity: 1, transform: 'none', filter: 'blur(0)' }],
      { duration: 620, easing: 'cubic-bezier(.2,.9,.25,1)' });
  }, [at]);

  if (!settings) return null;
  return (
    <main class="wl" data-step={step.id}>
      <div class="wl-blobs" aria-hidden="true"><i /><i /><i /></div>
      <header class="wl-top">
        <img src="/wordmark.png" alt="Bookie" class="h-8 w-auto" />
        <ol class="wl-dots" aria-label="Steps">
          {STEPS.map((s, i) => (
            <li key={s.id}><button type="button" aria-label={`Step ${i + 1}: ${s.title}`} aria-current={i === at ? 'step' : undefined} data-done={i < at || undefined} onClick={() => go(i)} /></li>
          ))}
        </ol>
        <span class="w-[96px]" />
      </header>

      <div ref={stage} class="wl-stage" key={step.id}>
        <h1 class="wl-title" aria-live="polite">{step.title.split(' ').map((w, i) => <><span key={i} style={{ '--d': `${i * 70}ms` }}>{w}</span>{' '}</>)}</h1>
        <div class="wl-body">
          <Body id={step.id} settings={settings} custom={custom} activeId={theme.id} dark={mode === 'dark'} access={access} next={() => go(at + 1)} />
        </div>
      </div>

      <footer class="wl-nav">
        {at > 0 && step.id !== 'done' ? <button type="button" class="wl-back" onClick={() => go(at - 1)}><Icon name="chevron-left" size={18} />Back</button> : <span />}
        {step.id === 'hello' ? <button type="button" class="wl-next" onClick={() => go(1)}>Let’s go<Icon name="arrow-right" size={18} /></button>
          : step.id === 'done' ? <button type="button" class="wl-next" onClick={() => void finish()}>Start using Bookie<Icon name="arrow-right" size={18} /></button>
          : <button type="button" class="wl-next" onClick={() => go(at + 1)}>{step.id === 'access' && !access ? 'Maybe later' : 'Next'}<Icon name="arrow-right" size={18} /></button>}
      </footer>
    </main>
  );
}

async function finish() {
  await onboardedItem.setValue(true);
  const tab = await browser.tabs.getCurrent().catch(() => undefined);
  if (tab?.id) await browser.tabs.remove(tab.id);
  else close();
}

function Body({ id, settings, custom, activeId, dark, access, next }: {
  id: StepId; settings: Settings; custom: Theme[]; activeId: string; dark: boolean; access?: boolean; next: () => void;
}) {
  switch (id) {
    case 'hello': return <Hello />;
    case 'theme': return <PickTheme settings={settings} custom={custom} activeId={activeId} dark={dark} />;
    case 'dashboard': return <Dashboard settings={settings} />;
    case 'powers': return <Powers settings={settings} />;
    case 'access': return <Access access={!!access} next={next} />;
    case 'done': return <Done />;
  }
}

function Hello() {
  return (
    <div class="wl-hello">
      <img src="/icon/128.png" alt="" class="wl-logo" />
      <div class="wl-chips">{['Themes', 'Search', 'Peek', 'Grades', 'To-do'].map((t, i) => <span key={t} style={{ '--d': `${300 + i * 90}ms` }}>{t}</span>)}</div>
    </div>
  );
}

function PickTheme({ settings, custom, activeId, dark }: { settings: Settings; custom: Theme[]; activeId: string; dark: boolean }) {
  const themes = [...custom, ...BUILT_IN_THEMES].filter((t) => t.mode === (dark ? 'dark' : 'light'));
  return (
    <div class="flex w-full flex-col items-center gap-6">
      <Segmented<DarkModeSetting> class="lg w-[320px]" label="Brightness" value={settings.darkMode} options={MODES} onChange={(v) => void patchSettings({ darkMode: v })} />
      <div class="wl-tiles">
        {themes.map((t, i) => (
          <div key={t.id} class="wl-pop" style={{ '--d': `${i * 28}ms` }}>
            <ThemeTile theme={t} active={t.id === activeId} onPick={() => void useTheme(t.id, custom, dark)} />
          </div>
        ))}
      </div>
    </div>
  );
}

const COLUMNS: { id: string; label: string }[] = [{ id: 'auto', label: 'Auto' }, { id: '2', label: '2' }, { id: '3', label: '3' }, { id: '4', label: '4' }];
const COLORS: { id: Settings['cardColorMode']; label: string }[] = [{ id: 'accent', label: 'Rich' }, { id: 'tinted', label: 'Tinted' }, { id: 'minimal', label: 'Minimal' }];
const CODES = ['BIO 201', 'MATH 221', 'HIST 110', 'PSYC 101', 'ENGL 102', 'CHEM 115'];
const SCORES = ['88% B+', '93% A', '77% C', '91% A-', '86% B', '90% A-'];

/** A tiny Canvas dashboard that follows every switch as it flips. */
function Dashboard({ settings: s }: { settings: Settings }) {
  const cols = s.gridColumns === 'auto' ? 3 : Number(s.gridColumns);
  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
    <label class="wl-row"><span>{label}</span><input type="checkbox" role="switch" class="input" checked={on} onChange={(e) => set((e.target as HTMLInputElement).checked)} /></label>
  );
  return (
    <div class="wl-dash">
      <div class="wl-mock" aria-hidden="true" data-todo={!s.hideNativeTodo || undefined}>
        <div class="wl-mock-nav"><i /><i /><i /><i /></div>
        <div class="wl-mock-cards" style={{ '--cols': cols }} data-color={s.cardColorMode} data-density={s.cardDensity}>
          {CODES.map((code, i) => (
            <div key={code} class="wl-card" style={{ '--c': COURSE_SLOTS[i % COURSE_SLOTS.length]!.dot, '--d': `${i * 40}ms` }}>
              <div class="wl-card-hero">{s.showGradeBadges ? <span class="wl-badge">{SCORES[i]}</span> : null}</div>
              <div class="wl-card-body"><b>{code}</b>{s.hideCardFooter ? null : <><small>Fall 2026</small><span class="wl-card-icons"><i /><i /><i /></span></>}</div>
            </div>
          ))}
        </div>
        <div class="wl-mock-todo"><b>To Do</b><i /><i /><i /></div>
      </div>
      <div class="wl-controls bk-group">
        <div class="wl-row"><span>Columns</span><Segmented label="Columns" value={String(s.gridColumns)} options={COLUMNS} onChange={(v) => void patchSettings({ gridColumns: v === 'auto' ? 'auto' : Number(v) as 2 | 3 | 4 })} /></div>
        <div class="wl-row"><span>Cards</span><Segmented label="Card color" value={s.cardColorMode} options={COLORS} onChange={(v) => void patchSettings({ cardColorMode: v })} /></div>
        {toggle('To-do list', !s.hideNativeTodo, (v) => void patchSettings({ hideNativeTodo: !v }))}
        {toggle('Grades on cards', s.showGradeBadges, (v) => void patchSettings({ showGradeBadges: v }))}
        {toggle('Simpler cards', s.hideCardFooter, (v) => void patchSettings({ hideCardFooter: v }))}
      </div>
    </div>
  );
}

function Powers({ settings: s }: { settings: Settings }) {
  return (
    <div class="wl-powers">
      <Power title="Class Search" sub="Everything in every class. Ctrl K." on={s.classSearch} set={(v) => void patchSettings({ classSearch: v })}>
        <div class="wl-demo-search" aria-hidden="true">
          <div class="wl-q"><Icon name="search" size={14} /><span class="wl-type">lab report</span></div>
          {['Lab report 4: Osmosis', 'Lab report template.docx', 'Lab 3: Transport'].map((t, i) => <div key={t} class="wl-hit" style={{ '--d': `${1.4 + i * 0.15}s` }}><Icon name={i === 1 ? 'file' : 'clipboard-list'} size={13} />{t}</div>)}
        </div>
      </Power>
      <Power title="Peek" sub="Preview any item without leaving the page." on={s.peek} set={(v) => void patchSettings({ peek: v })}>
        <div class="wl-demo-peek" aria-hidden="true">
          {[0, 1, 2, 3].map((i) => <div key={i} class="wl-li"><Icon name={i === 1 ? 'file-text' : 'file'} size={13} /><i style={{ width: `${70 - i * 9}%` }} />{i === 1 ? <span class="wl-pill"><Icon name="eye" size={11} />Peek</span> : null}</div>)}
          <div class="wl-sheet"><b /><i /><i /><i /></div>
        </div>
      </Power>
      <Power title="What’s New" sub="See what teachers added since you last looked." on={s.whatsNew} set={(v) => void patchSettings({ whatsNew: v })}>
        <div class="wl-demo-new" aria-hidden="true">
          {['Week 9: Genetics', 'Lecture 17 slides.pdf', 'Lab report 5', 'Study guide: Final'].map((t, i) => (
            <div key={t} class="wl-li"><Icon name={i === 1 ? 'file' : i === 2 ? 'clipboard-list' : 'file-text'} size={13} /><span class="wl-li-t">{t}</span>{i === 1 || i === 3 ? <span class="wl-new" style={{ '--d': `${i * 0.25}s` }}>New</span> : null}</div>
          ))}
        </div>
      </Power>
    </div>
  );
}

function Power({ title, sub, on, set, children }: { title: string; sub: string; on: boolean; set: (v: boolean) => void; children: ComponentChildren }) {
  return (
    <label class="wl-power" data-on={on || undefined}>
      <div class="wl-demo">{children}</div>
      <div class="flex items-center gap-3">
        <div class="min-w-0 flex-1"><strong class="block text-base">{title}</strong><span class="text-[13px] text-bk-muted">{sub}</span></div>
        <input type="checkbox" role="switch" class="input" checked={on} aria-label={title} onChange={(e) => set((e.target as HTMLInputElement).checked)} />
      </div>
    </label>
  );
}

function Access({ access, next }: { access: boolean; next: () => void }) {
  return (
    <div class="wl-access">
      <div class="wl-lock" data-on={access || undefined}><Icon name={access ? 'check' : 'graduation-cap'} size={40} /></div>
      {access
        ? <p class="text-lg font-semibold">Canvas is connected.</p>
        : <button type="button" class="wl-next wl-big" onClick={async () => { await lmsAccessItem.setValue(true); setTimeout(next, 900); }}>Allow Canvas access</button>}
      <p class="wl-fine">Bookie uses your existing school login to read courses, deadlines, grades and assignment scores on supported sites, and keeps them in this browser to show tasks, grades and what-if estimates. Bookie has no servers, analytics or tracking. Reload open school tabs afterwards. You can turn this off any time in Settings.</p>
    </div>
  );
}

function Done() {
  const bits = Array.from({ length: 48 }, (_, i) => i);
  return (
    <div class="wl-done">
      <div class="wl-confetti" aria-hidden="true">
        {bits.map((i) => <i key={i} style={{ '--a': `${(i * 137.5) % 360}deg`, '--r': `${120 + (i * 53) % 220}px`, '--c': ['#FF4D4D', '#FF8A1F', '#FFC21A', '#2F7BF6', '#8B5CF6', '#10B981'][i % 6], '--d': `${(i % 8) * 25}ms` }} />)}
      </div>
      <div class="wl-check"><Icon name="check" size={56} /></div>
      <p class="wl-hint"><kbd class="kbd">Ctrl</kbd> <kbd class="kbd">K</kbd> on Canvas opens everything.</p>
    </div>
  );
}
