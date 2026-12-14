import { lazy, Suspense } from 'preact/compat';
import { useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { addCustomDomain, removeCustomDomain } from '../../core/domains';
import { idbList, idbPut, type Deck, type Note } from '../../core/idb';
import { cleanDeck, cleanNote, validateDeck, validateNote } from '../../core/messages';
import {
  APP_ICONS, appIconPath, customDomainsItem, deleteCustomTheme, LAUNCHER_VISIBILITY, lmsAccessItem, MOTION_STYLES,
  patchSettings, saveCustomTheme, snapshotsItem, themeHistoryItem, type AppIcon, type Settings,
} from '../../core/storage';
import type { Platform } from '../../core/types';
import { clamp, uid } from '../../core/util';
import { useTheme } from '../../features/focus/controller';
import { COURSE_SLOTS, courseSlot, slotStyle } from '../../features/themes/course-colors';
import { BUILT_IN_THEMES } from '../../features/themes/presets';
import { exportTheme, importTheme, ThemeImportError } from '../../features/themes/serialize';
import type { Theme, ThemeMode } from '../../features/themes/types';
import { pageCommands } from '../commands';
import { Field, Icon, PolishToggles, Switch, ThemePreview } from '../components';
import { useAppliedTheme, useCustomThemes, useItem, useSettings } from '../hooks';
import { Layout, PageHeader, useHashRoute, type NavItem } from '../Layout';
import { LmsAccess } from '../LmsAccess';

const ThemeEditor = lazy(() => import('./ThemeEditor').then((m) => ({ default: m.ThemeEditor })));

const ROUTES = ['appearance', 'themes', 'courses', 'focus', 'domains', 'data'] as const;
type Route = (typeof ROUTES)[number];
const NAV: NavItem<Route>[] = [
  { id: 'appearance', label: 'Appearance', icon: 'sun-moon' },
  { id: 'themes', label: 'Themes', icon: 'palette' },
  { id: 'courses', label: 'Courses', icon: 'graduation-cap' },
  { id: 'focus', label: 'Focus timer', icon: 'timer' },
  { id: 'domains', label: 'School websites', icon: 'globe' },
  { id: 'data', label: 'Your data', icon: 'shield-check' },
];

export function OptionsApp() {
  const settings = useSettings();
  const custom = useCustomThemes();
  const resolved = useAppliedTheme(settings, custom);
  const [route, setRoute] = useHashRoute(ROUTES, 'appearance');
  if (!settings) return null;
  return (
    <Layout title="Settings" nav={NAV} route={route} onRoute={setRoute} dark={resolved.mode === 'dark'} commands={pageCommands}>
      {route === 'appearance' && <Appearance s={settings} custom={custom} />}
      {route === 'themes' && <Themes custom={custom} activeId={resolved.theme.id} mode={resolved.mode} />}
      {route === 'courses' && <Courses s={settings} mode={resolved.mode} />}
      {route === 'focus' && <FocusSettings s={settings} />}
      {route === 'domains' && <Domains />}
      {route === 'data' && <Data />}
    </Layout>
  );
}

function Section({ title, children, description }: { title: string; description?: string; children: preact.ComponentChildren }) {
  return (
    <section class="card mb-4 gap-3 p-5">
      <div><h2 class="text-base">{title}</h2>{description ? <p class="mt-0.5 text-bk-muted">{description}</p> : null}</div>
      {children}
    </section>
  );
}

// ---------------------------------------------------------------- appearance

function Appearance({ s, custom }: { s: Settings; custom: Theme[] }) {
  const all = [...BUILT_IN_THEMES, ...custom];
  const pick = (mode: ThemeMode) => all.filter((t) => t.mode === mode);
  return (
    <>
      <PageHeader title="Appearance" description="Dark mode recolors your LMS with its own color variables. Bookie never inverts pages." />
      <Section title="Dark mode">
        <div class="flex flex-wrap gap-2" role="radiogroup" aria-label="Dark mode">
          {(['light', 'dark', 'system', 'schedule'] as const).map((m) => (
            <label key={m} class={`btn cursor-pointer ${s.darkMode === m ? '' : ''}`} data-variant={s.darkMode === m ? 'primary' : 'outline'} data-size="sm">
              <input type="radio" name="dark" checked={s.darkMode === m} onChange={() => void patchSettings({ darkMode: m })} />
              {{ light: 'Always light', dark: 'Always dark', system: 'Match my computer', schedule: 'On a schedule' }[m]}
            </label>
          ))}
        </div>
        {s.darkMode === 'schedule' ? (
          <div class="flex flex-wrap gap-3">
            <Field label="Dark from"><input class="input w-32 tabular-nums" type="time" value={s.darkFrom} onChange={(e) => void patchSettings({ darkFrom: (e.target as HTMLInputElement).value })} /></Field>
            <Field label="Until"><input class="input w-32 tabular-nums" type="time" value={s.darkTo} onChange={(e) => void patchSettings({ darkTo: (e.target as HTMLInputElement).value })} /></Field>
          </div>
        ) : null}
        <div class="grid gap-3 sm:grid-cols-2">
          <Field label="Light theme">
            <select class="select" value={s.lightThemeId} onChange={(e) => void patchSettings({ lightThemeId: (e.target as HTMLSelectElement).value })}>
              {pick('light').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
          <Field label="Dark theme">
            <select class="select" value={s.darkThemeId} onChange={(e) => void patchSettings({ darkThemeId: (e.target as HTMLSelectElement).value })}>
              {pick('dark').map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </Field>
        </div>
      </Section>

      <AppIconPicker value={s.appIcon} />
      <LauncherSettings settings={s} />

      <Section title="Motion" description="Choose how Bookie pages and cards appear. Your system’s reduced-motion preference takes priority.">
        <Field label="Entrance animations">
          <select class="select w-40" value={s.motion} onChange={(e) => void patchSettings({ motion: e.currentTarget.value as Settings['motion'] })}>
            {MOTION_STYLES.map((style) => (
              <option key={style} value={style}>{{ slide: 'Slide', pop: 'Pop', none: 'Off' }[style]}</option>
            ))}
          </select>
        </Field>
      </Section>

      <Section title="Auto-rotate themes" description="Switch to the next theme in your list on a schedule. Light and dark themes rotate separately.">
        <Switch label="Rotate themes" checked={s.rotate.enabled} onChange={(v) => void patchSettings({ rotate: { ...s.rotate, enabled: v } })} />
        <Field label="Change every">
          <select class="select w-40" value={s.rotate.every} onChange={(e) => void patchSettings({ rotate: { ...s.rotate, every: (e.target as HTMLSelectElement).value as Settings['rotate']['every'] } })}>
            <option value="hour">Hour</option><option value="day">Day</option><option value="week">Week</option>
          </select>
        </Field>
        <div class="flex flex-wrap gap-2">
          {all.map((t) => {
            const on = s.rotate.themeIds.includes(t.id);
            return (
              <label key={t.id} class="btn cursor-pointer" data-variant={on ? 'secondary' : 'outline'} data-size="sm">
                <input type="checkbox" checked={on} onChange={() => void patchSettings({ rotate: { ...s.rotate, themeIds: on ? s.rotate.themeIds.filter((x) => x !== t.id) : [...s.rotate.themeIds, t.id] } })} />
                <Swatch theme={t} size={14} />{t.name}
              </label>
            );
          })}
        </div>
      </Section>

      <Section title="Canvas superpowers" description="Read-only, on Canvas only, and never on quizzes.">
        <Switch label="Class Search" hint="Ctrl K searches every assignment, discussion, announcement, quiz, page and file in all your classes, from any Canvas page. The class you're in comes first." checked={s.classSearch} onChange={(v) => void patchSettings({ classSearch: v })} />
        <Switch label="Peek" hint="Preview pages, assignments, discussions and files in place. Hover a link or press Space on it; ← and → walk the module." checked={s.peek} onChange={(v) => void patchSettings({ peek: v })} />
        <Switch label="What’s New" hint="Flags files, pages and assignments your teachers added since you last looked: on course cards, next to links, and at the top of Ctrl K." checked={s.whatsNew} onChange={(v) => void patchSettings({ whatsNew: v })} />
        <button type="button" class="btn self-start" data-variant="outline" data-size="sm" onClick={() => void browser.tabs.create({ url: browser.runtime.getURL('/welcome.html') })}><Icon name="sparkles" size={14} />Replay the welcome tour</button>
      </Section>

      <Section title="On LMS pages">
        <Switch label="Theme my LMS" hint="Turn off to keep your school’s colors and use only the sidebar." checked={s.themeLms} onChange={(v) => void patchSettings({ themeLms: v })} />
        <Switch label="Grade badges on course cards" checked={s.showGradeBadges} onChange={(v) => void patchSettings({ showGradeBadges: v })} />
        <p class="flex items-center gap-2 text-xs text-bk-muted"><Icon name="shield-check" size={14} />On quizzes and exams Bookie turns everything off automatically.</p>
      </Section>

      <Section title="Canvas layout" description="Changes spacing and shape on Canvas. These also work with your school’s own colors.">
        <PolishToggles settings={s} />
      </Section>
    </>
  );
}

function AppIconPicker({ value }: { value: AppIcon }) {
  return (
    <Section title="App icon" description="Shown in your browser’s toolbar.">
      <div class="flex flex-wrap gap-3" role="radiogroup" aria-label="App icon">
        {(Object.keys(APP_ICONS) as AppIcon[]).map((id) => (
          <label key={id} class={`flex w-28 cursor-pointer flex-col items-center gap-2 rounded-xl border-2 p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-bk-accent ${value === id ? 'border-bk-accent bg-bk-surface-2' : 'border-bk-border'}`}>
            <input class="sr-only" type="radio" name="app-icon" checked={value === id} onChange={() => void patchSettings({ appIcon: id })} />
            <img src={appIconPath(id, 128)} alt="" width={64} height={64} />
            <span class="text-sm font-medium">{APP_ICONS[id]}</span>
          </label>
        ))}
      </div>
    </Section>
  );
}

function LauncherSettings({ settings: s }: { settings: Settings }) {
  return (
    <Section title="Bookie button">
      <div class="grid max-w-[200px] gap-3">
        <Field label="Visibility">
          <select class="select" value={s.launcherVisibility} onChange={(e) => void patchSettings({ launcherVisibility: e.currentTarget.value as Settings['launcherVisibility'] })}>
            {Object.entries(LAUNCHER_VISIBILITY).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </select>
        </Field>
      </div>
      {s.launcherVisibility === 'hidden' ? <p class="text-xs text-bk-muted">On a school page, press Ctrl+K or ⌘K and choose Open Bookie sidebar.</p> : null}
    </Section>
  );
}

function Swatch({ theme, size = 28 }: { theme: Theme; size?: number }) {
  return <span class="inline-block shrink-0 rounded-full border border-bk-border" style={{ width: size, height: size, background: `linear-gradient(135deg, ${theme.colors.bg} 50%, ${theme.colors.accent} 50%)` }} />;
}

// ---------------------------------------------------------------- themes

function Themes({ custom, activeId, mode }: { custom: Theme[]; activeId: string; mode: ThemeMode }) {
  const [editing, setEditing] = useState<Theme | null>(null);
  const [code, setCode] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const history = useItem(themeHistoryItem) ?? [];

  const remix = (t: Theme) => setEditing({ ...structuredClone(t), id: uid('t_'), name: `${t.name} remix`, builtIn: undefined });
  const copy = async (t: Theme) => {
    await navigator.clipboard.writeText(exportTheme(t));
    setMsg({ ok: true, text: `Copied a share code for ${t.name}.` });
  };

  if (editing) {
    return (
      <Suspense fallback={<p class="text-bk-muted">Loading editor…</p>}>
        <ThemeEditor initial={editing} onCancel={() => setEditing(null)} onSave={async (t) => { await saveCustomTheme(t); await useTheme(t.id, [...custom, t], mode === 'dark'); setEditing(null); }} />
      </Suspense>
    );
  }

  const card = (t: Theme) => (
    <li key={t.id} class={`card gap-2 p-3 ${t.id === activeId ? 'outline-2 outline-bk-accent' : ''}`}>
      <button type="button" class="flex flex-col gap-2 text-left" onClick={() => void useTheme(t.id, custom, mode === 'dark')} aria-label={`Use ${t.name}`}>
        <ThemePreview theme={t} />
        <span class="flex items-center gap-1 font-medium">{t.name}{t.id === activeId ? <span class="badge ml-auto" data-variant="secondary">Active</span> : null}</span>
      </button>
      <div class="flex gap-1">
        <button type="button" class="btn" data-variant="ghost" data-size="xs" onClick={() => remix(t)}>Remix</button>
        <button type="button" class="btn" data-variant="ghost" data-size="xs" onClick={() => void copy(t)}>Share</button>
        {!t.builtIn ? (
          <>
            <button type="button" class="btn" data-variant="ghost" data-size="xs" onClick={() => setEditing(t)}>Edit</button>
            <button type="button" class="btn ml-auto" data-variant="ghost" data-size="icon-xs" aria-label={`Delete ${t.name}`} onClick={() => void deleteCustomTheme(t.id)}><Icon name="trash-2" size={14} /></button>
          </>
        ) : null}
      </div>
    </li>
  );

  return (
    <>
      <PageHeader title="Themes" description="Pick one, remix a built-in, or build your own. Share themes as a short code; nothing is uploaded."
        actions={<button type="button" class="btn" onClick={() => remix(BUILT_IN_THEMES[0]!)}><Icon name="plus" size={14} />New theme</button>} />
      {msg ? <p class={`mb-3 ${msg.ok ? 'text-bk-success' : 'text-bk-danger'}`} role="status">{msg.text}</p> : null}
      {custom.length ? (
        <>
          <h2 class="mb-2 text-base">Your themes</h2>
          <ul class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">{custom.map(card)}</ul>
        </>
      ) : null}
      <h2 class="mb-2 text-base">Built-in</h2>
      <ul class="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">{BUILT_IN_THEMES.map(card)}</ul>

      <Section title="Import a theme" description="Paste a code that starts with BK1. or theme JSON.">
        <form class="flex gap-2" onSubmit={async (e) => {
          e.preventDefault();
          try {
            const t = importTheme(code);
            await saveCustomTheme(t);
            setCode('');
            setMsg({ ok: true, text: `Imported ${t.name}.` });
          } catch (err) {
            setMsg({ ok: false, text: err instanceof ThemeImportError ? err.message : 'That theme code couldn’t be read.' });
          }
        }}>
          <input class="input flex-1 font-mono text-xs" placeholder="BK1.eyJuIjoi…" aria-label="Theme code" value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)} />
          <button type="submit" class="btn" disabled={!code.trim()}><Icon name="download" size={14} />Import</button>
        </form>
      </Section>

      <Section title="Theme history" description="Every theme you’ve switched to, newest first.">
        {history.length ? (
          <ul class="flex max-h-64 flex-col overflow-auto">
            {history.slice(0, 300).map((h, i) => (
              <li key={i} class="flex items-center gap-3 border-t border-bk-border py-1.5 first:border-t-0">
                <Icon name="history" size={14} class="text-bk-muted" />
                <span class="flex-1">{h.name}</span>
                <span class="text-xs text-bk-muted tabular-nums">{new Date(h.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>
                <button type="button" class="btn" data-variant="ghost" data-size="xs" onClick={() => void useTheme(h.id, custom, mode === 'dark')}>Use</button>
              </li>
            ))}
          </ul>
        ) : <p class="text-bk-muted">Themes you pick will show up here.</p>}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- courses

function Courses({ s, mode }: { s: Settings; mode: ThemeMode }) {
  const snaps = useItem(snapshotsItem) ?? {};
  const courses = Object.values(snaps).flatMap((x) => x.courses);
  const set = (key: string, patch: { nickname?: string; color?: string }) => {
    const prev = s.courseStyle[key] ?? {};
    const next = { ...prev, ...patch };
    if (!next.nickname) delete next.nickname;
    if (!next.color) delete next.color;
    return patchSettings({ courseStyle: { ...s.courseStyle, [key]: next } });
  };
  return (
    <>
      <PageHeader title="Courses" description="Nicknames and colors show on your LMS dashboard cards, to-dos and planner. Only you see them." />
      {!courses.length ? <p class="text-bk-muted">Open your LMS dashboard once and your courses will appear here.</p> : (
        <ul class="card gap-0 p-0">
          {courses.map((c) => {
            const st = s.courseStyle[c.key] ?? {};
            const slot = courseSlot(c.key, st.color);
            return (
              <li key={c.key} class="flex flex-wrap items-center gap-3 border-t border-bk-border px-4 py-3 first:border-t-0" style={slotStyle(slot, mode)}>
                <span class="bk-dot" />
                <div class="min-w-[200px] flex-1">
                  <div class="font-medium">{c.name}</div>
                  <div class="text-xs text-bk-muted">{new URL(c.origin).hostname}</div>
                </div>
                <input class="input w-48" placeholder="Nickname" aria-label={`Nickname for ${c.name}`} value={st.nickname ?? ''} maxLength={60}
                  onChange={(e) => void set(c.key, { nickname: (e.target as HTMLInputElement).value.trim() })} />
                <div class="flex gap-1" role="radiogroup" aria-label={`Color for ${c.name}`}>
                  {COURSE_SLOTS.map((cs, i) => (
                    <button key={cs.name} type="button" role="radio" aria-checked={slot === i} aria-label={cs.name} title={cs.name}
                      onClick={() => void set(c.key, { color: String(i) })}
                      class={`size-6 rounded-full border-2 ${slot === i ? 'border-bk-text' : 'border-transparent'}`} style={{ background: cs.dot }} />
                  ))}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

// ---------------------------------------------------------------- focus

function FocusSettings({ s }: { s: Settings }) {
  const [notifyError, setNotifyError] = useState('');
  const num = (v: string, lo: number, hi: number) => clamp(Math.round(Number(v) || lo), lo, hi);
  const f = s.focus;
  const b = s.breathing;
  return (
    <>
      <PageHeader title="Focus timer" description="The timer keeps running in the background. The toolbar badge shows minutes left." />
      <Section title="Pomodoro">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Focus (min)"><input class="input tabular-nums" type="number" min="1" max="180" value={f.work} onChange={(e) => void patchSettings({ focus: { ...f, work: num((e.target as HTMLInputElement).value, 1, 180) } })} /></Field>
          <Field label="Short break"><input class="input tabular-nums" type="number" min="1" max="60" value={f.short} onChange={(e) => void patchSettings({ focus: { ...f, short: num((e.target as HTMLInputElement).value, 1, 60) } })} /></Field>
          <Field label="Long break"><input class="input tabular-nums" type="number" min="1" max="90" value={f.long} onChange={(e) => void patchSettings({ focus: { ...f, long: num((e.target as HTMLInputElement).value, 1, 90) } })} /></Field>
          <Field label="Long break every"><input class="input tabular-nums" type="number" min="1" max="12" value={f.longEvery} onChange={(e) => void patchSettings({ focus: { ...f, longEvery: num((e.target as HTMLInputElement).value, 1, 12) } })} /></Field>
        </div>
        <Switch label="Start the next phase automatically" checked={f.autoStart} onChange={(v) => void patchSettings({ focus: { ...f, autoStart: v } })} />
        <Switch label="Notify me when a phase ends" hint="Chrome will ask to allow notifications." checked={f.notify} onChange={async (v) => {
          setNotifyError('');
          if (v && !(await browser.permissions.request({ permissions: ['notifications'] }))) {
            setNotifyError('Chrome didn’t allow notifications. The badge still shows time left.');
            return;
          }
          await patchSettings({ focus: { ...f, notify: v } });
        }} />
        {notifyError ? <p class="text-xs text-bk-danger">{notifyError}</p> : null}
      </Section>
      <Section title="Breathing break">
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Field label="Length (s)"><input class="input tabular-nums" type="number" min="15" max="600" value={b.seconds} onChange={(e) => void patchSettings({ breathing: { ...b, seconds: num((e.target as HTMLInputElement).value, 15, 600) } })} /></Field>
          <Field label="Breathe in (s)"><input class="input tabular-nums" type="number" min="2" max="12" value={b.inhale} onChange={(e) => void patchSettings({ breathing: { ...b, inhale: num((e.target as HTMLInputElement).value, 2, 12) } })} /></Field>
          <Field label="Hold (s)"><input class="input tabular-nums" type="number" min="0" max="12" value={b.hold} onChange={(e) => void patchSettings({ breathing: { ...b, hold: num((e.target as HTMLInputElement).value, 0, 12) } })} /></Field>
          <Field label="Breathe out (s)"><input class="input tabular-nums" type="number" min="2" max="16" value={b.exhale} onChange={(e) => void patchSettings({ breathing: { ...b, exhale: num((e.target as HTMLInputElement).value, 2, 16) } })} /></Field>
        </div>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- domains

const PLATFORMS: { id: Platform | 'auto'; label: string }[] = [
  { id: 'auto', label: 'Detect automatically' },
  { id: 'canvas', label: 'Canvas' },
  { id: 'brightspace', label: 'Brightspace (D2L)' },
  { id: 'blackboard', label: 'Blackboard' },
  { id: 'moodle', label: 'Moodle' },
];

function Domains() {
  const domains = useItem(customDomainsItem) ?? [];
  const [input, setInput] = useState('');
  const [platform, setPlatform] = useState<Platform | 'auto'>('auto');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <>
      <PageHeader title="School websites" description="Bookie works on instructure.com, brightspace.com, blackboard.com, moodlecloud.com and Google Classroom out of the box. If your school hosts its own LMS, add it here. Chrome asks for access to that one site only." />
      <Section title="Add a website">
        <form class="flex flex-wrap gap-2" onSubmit={async (e) => {
          e.preventDefault();
          setMsg(null);
          try {
            const d = await addCustomDomain(input, platform);
            setInput('');
            setMsg({ ok: true, text: `Bookie now runs on ${d.origin}. Reload any open tabs from that site.` });
          } catch (err) {
            setMsg({ ok: false, text: (err as Error).message });
          }
        }}>
          <input class="input min-w-[240px] flex-1" placeholder="canvas.myschool.edu" aria-label="Website address" value={input} onInput={(e) => setInput((e.target as HTMLInputElement).value)} />
          <select class="select w-52" aria-label="LMS type" value={platform} onChange={(e) => setPlatform((e.target as HTMLSelectElement).value as Platform | 'auto')}>
            {PLATFORMS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
          <button type="submit" class="btn" disabled={!input.trim()}><Icon name="plus" size={14} />Allow site</button>
        </form>
        {msg ? <p class={`text-xs ${msg.ok ? 'text-bk-success' : 'text-bk-danger'}`} role="status">{msg.text}</p> : null}
      </Section>
      <Section title="Allowed websites">
        {domains.length ? (
          <ul>
            {domains.map((d) => (
              <li key={d.origin} class="flex items-center gap-3 border-t border-bk-border py-2 first:border-t-0">
                <Icon name="globe" class="text-bk-muted" />
                <span class="flex-1 font-medium">{d.origin}</span>
                <span class="badge" data-variant="outline">{PLATFORMS.find((p) => p.id === d.platform)?.label ?? d.platform}</span>
                <button type="button" class="btn" data-variant="ghost" data-size="sm" onClick={() => void removeCustomDomain(d.origin)}>Remove</button>
              </li>
            ))}
          </ul>
        ) : <p class="text-bk-muted">No extra websites yet.</p>}
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- data

function Data() {
  const [msg, setMsg] = useState('');
  const lmsAccess = useItem(lmsAccessItem);
  const exportAll = async () => {
    const [local, sync, notes, decks] = await Promise.all([
      browser.storage.local.get(null), browser.storage.sync.get(null), idbList<Note>('notes'), idbList<Deck>('decks'),
    ]);
    delete local.lmsAccess;
    const blob = new Blob([JSON.stringify({ bookie: 1, exportedAt: new Date().toISOString(), local, sync, notes, decks }, null, 1)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `bookie-backup-${new Date().toISOString().slice(0, 10)}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importAll = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      if (data?.bookie !== 1) throw new Error();
      if (data.local && typeof data.local === 'object') {
        delete data.local.lmsAccess;
        await browser.storage.local.set(data.local);
      }
      if (data.sync && typeof data.sync === 'object') await browser.storage.sync.set(data.sync);
      for (const n of Array.isArray(data.notes) ? data.notes : []) if (validateNote(n)) await idbPut('notes', cleanNote(n));
      for (const d of Array.isArray(data.decks) ? data.decks : []) if (validateDeck(d)) await idbPut('decks', cleanDeck(d));
      setMsg('Backup restored.');
    } catch {
      setMsg('That file isn’t a Bookie backup.');
    }
  };
  return (
    <>
      <PageHeader title="Your data" description="Chrome can sync settings and themes through your Chrome profile. Your school data, planner and notes stay in this browser unless you export or share them." />
      {lmsAccess !== undefined && <div class="mb-5"><LmsAccess allowed={lmsAccess} /></div>}
      <Section title="Backup">
        <div class="flex flex-wrap gap-2">
          <button type="button" class="btn" data-variant="outline" onClick={() => void exportAll()}><Icon name="download" size={14} />Download backup</button>
          <label class="btn cursor-pointer" data-variant="outline"><Icon name="upload" size={14} />Restore backup
            <input type="file" accept="application/json" class="sr-only" onChange={(e) => { const f = (e.target as HTMLInputElement).files?.[0]; if (f) void importAll(f); }} />
          </label>
        </div>
        {msg ? <p class="text-xs" role="status">{msg}</p> : null}
      </Section>
      <Section title="Clear cached LMS data" description="Removes saved courses, due dates and grade history. Your tasks, notes and settings stay.">
        <button type="button" class="btn w-fit" data-variant="destructive" onClick={async () => {
          await browser.storage.local.remove(['snapshots', 'gradeHistory']);
          setMsg('Cached LMS data cleared.');
        }}>Clear LMS cache</button>
      </Section>
    </>
  );
}
