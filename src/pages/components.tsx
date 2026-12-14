import type { ComponentChildren } from 'preact';
import { useCallback, useState } from 'preact/hooks';
import { browser } from 'wxt/browser';
import { courseLabel, formatDue } from '../core/util';
import { patchSettings, type Settings } from '../core/storage';
import type { Task } from '../core/types';
import { isOverdue, subtaskProgress } from '../features/todo/aggregate';
import { addSubtask, deletePersonalTask, removeSubtask, setDone, toggleSubtask } from '../features/todo/actions';
import { courseSlot, slotStyle } from '../features/themes/course-colors';
import { LAYOUT_CHOICES, LAYOUT_TOGGLES, swatches } from '../features/themes/layout';
import type { Theme, ThemeMode } from '../features/themes/types';
import { ICONS, PAGE_ICONS, svgIcon, type IconName } from '../ui/icons';
import { WORDMARK_EYES } from '../ui/eyes';
import { createThemePreview } from '../ui/theme-preview';

export function Icon({ name, size = 16, label, class: cls }: { name: IconName; size?: number; label?: string; class?: string }) {
  return <span class={`inline-flex shrink-0 ${cls ?? ''}`} dangerouslySetInnerHTML={{ __html: svgIcon({ ...ICONS, ...PAGE_ICONS }[name], size, label) }} />;
}

/** The eyes from the app icon beside the wordmark, sitting on its baseline. */
export function BookieLogo({ size = 28 }: { size?: number }) {
  return (
    <span class="inline-flex shrink-0 items-end gap-1.5">
      <span class="block shrink-0 [&_svg]:block [&_svg]:h-auto [&_svg]:w-full" style={{ width: `${Math.round(size * 30 / 26)}px`, paddingBottom: `${Math.round(size * 3 / 26)}px` }} dangerouslySetInnerHTML={{ __html: WORDMARK_EYES }} />
      <img src="/wordmark.png" alt="Bookie" class="w-auto shrink-0" style={{ height: `${size}px` }} />
    </span>
  );
}

export function Ring({ ratio, size = 56, stroke = 6, label, celebrate }: { ratio: number; size?: number; stroke?: number; label: string; celebrate?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <span class="relative inline-flex shrink-0">
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={label} class="shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bk-border)" stroke-width={stroke} />
      <circle
        cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bk-highlight)" stroke-width={stroke} stroke-linecap="round"
        stroke-dasharray={c.toFixed(2)} stroke-dashoffset={(c * (1 - Math.min(1, Math.max(0, ratio)))).toFixed(2)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ transition: 'stroke-dashoffset 600ms cubic-bezier(.25,0,.3,1)' }}
      />
    </svg>
    {celebrate ? <span class="bk-sparkle" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span> : null}
    </span>
  );
}

/** Tab bar with a sliding pill. Panels use id `panel-<id>`. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: {
  tabs: { id: T; label: string; icon?: IconName }[]; value: T; onChange: (t: T) => void; label: string;
}) {
  const at = tabs.findIndex((t) => t.id === value);
  return (
    <div
      class="bk-tabs" role="tablist" aria-label={label} style={`--n:${tabs.length};--i:${at}`}
      onKeyDown={(e: KeyboardEvent) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        e.preventDefault();
        const next = (at + step + tabs.length) % tabs.length;
        onChange(tabs[next]!.id);
        ((e.currentTarget as HTMLElement).children[next] as HTMLElement).focus();
      }}
    >
      {tabs.map((t) => (
        <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={t.id === value} aria-controls={t.id === value ? `panel-${t.id}` : undefined}
          tabIndex={t.id === value ? 0 : -1} onClick={() => onChange(t.id)} data-f={t.icon ? t.id : undefined}>{t.icon ? <Icon name={t.icon} size={18} /> : null}<span>{t.label}</span></button>
      ))}
    </div>
  );
}

/** A theme's card colors as a color grid. */
export function SwatchGrid({ theme }: { theme: Theme }) {
  const colors = swatches(theme);
  if (!colors.length) return null;
  return (
    <span class="flex h-4 overflow-hidden rounded-sm" aria-hidden="true">
      {colors.map((c, i) => <span key={i} class="flex-1" style={{ background: c }} />)}
    </span>
  );
}

/** A theme as the sidebar shows it: a miniature to-do list in its colors, the name, a check when worn. */
export function ThemeTile({ theme, active, onPick }: { theme: Theme; active: boolean; onPick: () => void }) {
  return (
    <button type="button" class="bk-tile" aria-pressed={active} aria-label={`Use ${theme.name} theme`} title={theme.name} onClick={onPick}>
      <span class="bk-tile-art"><ThemePreview theme={theme} /></span>
      <span class="bk-tile-caption"><span class="bk-tile-name truncate">{theme.name}</span><span class="bk-tile-check"><Icon name="check" size={11} /></span></span>
    </button>
  );
}

/** A miniature of a theme: a to-do list with its accent button and course dots. */
export function ThemePreview({ theme }: { theme: Theme }) {
  const mountPreview = useCallback((host: HTMLSpanElement | null) => {
    if (host) host.replaceChildren(createThemePreview(theme));
  }, [theme]);
  return <span class="block" ref={mountPreview} />;
}

export function Empty({ icon, children }: { icon: IconName; children: ComponentChildren }) {
  return (
    <div class="px-6 py-8 text-center text-bk-muted">
      <Icon name={icon} size={20} />
      <p class="mx-auto mt-2 max-w-[42ch]">{children}</p>
    </div>
  );
}

/** A course in a list: its color as a dot, then a muted short code. */
export function CourseTag({ style, label, title }: { style: string; label: string; title?: string }) {
  return (
    <span class="course-tag" style={style} title={title}>
      <span class="bk-dot" /><span class="truncate">{label}</span>
    </span>
  );
}

/** A to-do section under a hairline header. `fold` makes the header collapse it. */
export function Section({ title, count, fold, closed = false, danger, children }: {
  title: string; count?: number; fold?: boolean; closed?: boolean; danger?: boolean; children: ComponentChildren;
}) {
  const [open, setOpen] = useState(!closed);
  const cls = `sec-head ${danger ? 'text-bk-danger' : ''}`;
  const head = <>{title}{count ? <span class="font-normal text-bk-muted tabular-nums">{count}</span> : null}</>;
  return (
    <section class="flex flex-col">
      {fold ? (
        <h2><button type="button" class={`${cls} cursor-pointer`} aria-expanded={open} onClick={() => setOpen(!open)}>
          {head}<Icon name={open ? 'chevron-down' : 'chevron-right'} size={14} class="ml-auto text-bk-muted" />
        </button></h2>
      ) : <h2 class={cls}>{head}</h2>}
      {open ? children : null}
    </section>
  );
}

/** A segmented control: a raised thumb springs to the chosen option. */
export function Segmented<T extends string>({ value, options, onChange, label, class: cls }: {
  value: T; options: { id: T; label: string; count?: number; icon?: IconName }[]; onChange: (v: T) => void; label: string; class?: string;
}) {
  return (
    <div class={`bk-seg ${cls ?? ''}`} role="group" aria-label={label} style={`--n:${options.length};--i:${Math.max(0, options.findIndex((o) => o.id === value))}`}
      data-none={options.some((o) => o.id === value) ? undefined : ''}>
      {options.map((o) => (
        <button type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>
          {o.icon ? <Icon name={o.icon} size={15} /> : null}
          {o.label}{o.count ? <span class="ml-1 tabular-nums">{o.count}</span> : null}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ComponentChildren }) {
  return (
    <label class="flex flex-col gap-1">
      <span class="text-xs font-medium text-bk-muted">{label}</span>
      {children}
      {hint ? <span class="text-xs text-bk-muted">{hint}</span> : null}
    </label>
  );
}

export function Switch({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string }) {
  return (
    <label class="flex items-start justify-between gap-4 py-2">
      <span>
        <span class="block font-medium">{label}</span>
        {hint ? <span class="block text-xs text-bk-muted">{hint}</span> : null}
      </span>
      <input type="checkbox" role="switch" class="input" checked={checked} onChange={(e) => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

/** Dashboard columns, density, card color and clutter. */
function LayoutControls({ settings }: { settings: Settings }) {
  return (
    <>
      {LAYOUT_CHOICES.map((c) => (
        <div key={c.key} class="flex items-center justify-between gap-3 py-1">
          <span class="font-medium">{c.label}</span>
          <Segmented label={c.label} value={String(settings[c.key])} options={c.options.map(([v, label]) => ({ id: String(v), label }))}
            onChange={(id) => void patchSettings({ [c.key]: c.options.find(([v]) => String(v) === id)![0] })} />
        </div>
      ))}
      {LAYOUT_TOGGLES.map((t) => (
        <Switch key={t.key} label={t.label} hint={t.hint} checked={settings[t.key]} onChange={(v) => void patchSettings({ [t.key]: v })} />
      ))}
    </>
  );
}

/** The Canvas layout options, shared by the popup and settings. */
export function PolishToggles({ settings }: { settings: Settings }) {
  return (
    <div class="flex flex-col">
      <LayoutControls settings={settings} />
      <Switch label="Modern course cards" hint="Rounded cards, roomier modules, a course color dot." checked={settings.modernCards} onChange={(v) => void patchSettings({ modernCards: v })} />
      <Switch label="Hide Canvas’s To Do list" hint="Hides the whole right column on the dashboard. Elsewhere only To Do and Coming Up, so grade totals stay." checked={settings.hideNativeTodo} onChange={(v) => void patchSettings({ hideNativeTodo: v })} />
      <Switch label="Compact side navigation" hint="Tighter spacing in Canvas’s left menu." checked={settings.compactNav} onChange={(v) => void patchSettings({ compactNav: v })} />
    </div>
  );
}

export function TaskItem({ task, now, mode, courseStyle }: { task: Task; now: number; mode: ThemeMode; courseStyle?: Settings['courseStyle'] }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [bounce, setBounce] = useState(false);
  const overdue = isOverdue(task, now);
  const sub = subtaskProgress(task);
  const custom = task.courseKey ? courseStyle?.[task.courseKey] : undefined;
  const style = task.courseKey ? slotStyle(courseSlot(task.courseKey, custom?.color), mode) : undefined;
  const courseName = custom?.nickname || (task.courseName && courseLabel(task.courseName));
  const points = task.pointsPossible ? `${task.title} (${task.pointsPossible} pts)` : task.title;
  return (
    <li class="group flex min-h-11 items-start gap-3 border-b border-bk-border py-2.5 pr-1 pl-1.5 transition-colors last:border-b-0 hover:bg-bk-surface-2">
      <input
        type="checkbox" class={`input mt-px ${bounce && task.done ? 'bk-bounce' : ''}`} checked={task.done}
        aria-label={`Mark “${task.title}” ${task.done ? 'not done' : 'done'}`}
        onChange={() => {
          setBounce(!task.done);
          void setDone(task, !task.done);
        }}
      />
      <div class="min-w-0 flex-1">
        {task.url
          ? <a href={task.url} title={points} target="_blank" rel="noopener" class={`hover:underline ${task.done ? 'text-bk-muted line-through' : ''}`}>{task.title}</a>
          : <span title={points} class={`${task.done ? 'text-bk-muted line-through' : ''}`}>{task.title}</span>}
        <div class="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-bk-muted">
          {courseName && style ? <CourseTag style={style} label={courseName} title={task.courseName} /> : null}
          {task.itemType === 'event' ? <span class="inline-flex items-center gap-1"><Icon name="calendar" size={13} />Event</span> : null}
          {task.dueAt !== undefined ? <span class={`tabular-nums ${overdue ? 'text-bk-danger' : ''}`}>{overdue ? `Overdue, ${formatDue(task.dueAt, now)}` : formatDue(task.dueAt, now)}</span> : null}
          {sub ? <span class="tabular-nums">{sub} steps</span> : null}
        </div>
        {open ? (
          <div class="mt-2">
            <ul class="flex flex-col gap-1">
              {task.subtasks.map((s) => (
                <li key={s.id} class="flex items-center gap-2 text-xs">
                  <input type="checkbox" class="input" checked={s.done} aria-label={s.title} onChange={() => void toggleSubtask(task, s.id)} />
                  <span class={`flex-1 ${s.done ? 'text-bk-muted line-through' : ''}`}>{s.title}</span>
                  <button type="button" class="btn" data-variant="ghost" data-size="icon-xs" aria-label={`Remove step ${s.title}`} onClick={() => void removeSubtask(task, s.id)}><Icon name="x" size={14} /></button>
                </li>
              ))}
            </ul>
            <input
              class="input mt-2 h-7 text-xs" placeholder="Add a step and press Enter" aria-label={`New step for ${task.title}`} value={draft}
              onInput={(e) => setDraft((e.target as HTMLInputElement).value)}
              onKeyDown={async (e: KeyboardEvent) => {
                if (e.key === 'Enter' && draft.trim()) { setDraft(''); await addSubtask(task, draft); }
              }}
            />
          </div>
        ) : null}
      </div>
      {/* Quiet until the row is hovered or focused; always shown on touch. */}
      <div class="-my-1 flex opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100">
        <button type="button" class="btn" data-variant="ghost" data-size="icon-sm" aria-expanded={open} aria-label={open ? 'Hide steps' : 'Break into steps'} onClick={() => setOpen(!open)}>
          <Icon name={open ? 'chevron-down' : 'chevron-right'} />
        </button>
        {task.source === 'personal' ? (
          <button type="button" class="btn" data-variant="ghost" data-size="icon-sm" aria-label={`Delete “${task.title}”`} onClick={() => void deletePersonalTask(task.id)}>
            <Icon name="trash-2" />
          </button>
        ) : null}
      </div>
    </li>
  );
}

export function openPage(page: 'planner' | 'options', hash?: string) {
  if (location.pathname.endsWith(`/${page}.html`)) {
    location.hash = hash ?? '';
    return;
  }
  // Not window.open: a page opened that way can come up without the extension APIs.
  const url = browser.runtime.getURL(`/${page}.html` as '/planner.html');
  void browser.tabs.create({ url: hash ? `${url}#${hash}` : url });
}
