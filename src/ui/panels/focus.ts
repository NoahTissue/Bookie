import { focusItem, patchSettings, type FocusState } from '../../core/storage';
import { openBreathing } from '../../features/focus/breathing';
import { resetTimer, skipPhase, toggleTimer } from '../../features/focus/controller';
import { toEmbed } from '../../features/focus/embeds';
import { formatClock, PHASE_LABEL, remainingMs } from '../../features/focus/pomodoro';
import type { UiCtx } from '../context';
import { dateKey } from '../../core/util';
import { h, icon, iconButton, mount } from '../h';

const state: { focus: FocusState | null; playerLoaded: boolean; quote: number; tick?: ReturnType<typeof setTimeout>; cspBlocked: boolean } = {
  focus: null,
  playerLoaded: false,
  quote: Math.floor(Math.random() * 1000),
  cspBlocked: false,
};

let unwatch: (() => void) | null = null;
function ensureWatch(ctx: UiCtx) {
  if (unwatch) return;
  const update = (v: FocusState) => {
    state.focus = v;
    // Only when this tab is showing: re-rendering another one would steal its cursor.
    if (rootEl && !rootEl.closest('[hidden]')) ctx.rerender();
  };
  unwatch = focusItem.watch(update);
  void focusItem.getValue().then(update);
}

/** Forget everything tied to the current sidebar (it is being removed from the page). */
export function disposeFocusPanel(): void {
  unwatch?.();
  unwatch = null;
  clearTimeout(state.tick);
  rootEl = null;
  playerKey = '';
  state.playerLoaded = false;
}

// Persistent structure: only the timer/quote parts re-render, so a playing iframe is never
// torn down by a timer tick or a settings change elsewhere.
let rootEl: HTMLElement | null = null;
let slots: Record<'timer' | 'quote' | 'breathe' | 'player', HTMLDivElement>;
let playerKey = '';

export function renderFocus(ctx: UiCtx): HTMLElement {
  ensureWatch(ctx);
  if (!rootEl) {
    slots = { timer: h('div'), quote: h('div'), breathe: h('div'), player: h('div') };
    rootEl = h('div', { class: 'stack' }, slots.timer, slots.quote, slots.breathe, slots.player);
  }
  const s = ctx.engine.currentSettings;
  const f = state.focus ?? { phase: 'work' as const, running: false, cycle: 0, today: { date: '', count: 0 } };
  const now = ctx.now();
  const clock = h('div', { class: 'clock', 'aria-live': 'off' }, formatClock(remainingMs(f, s.focus, now)));

  // A display clock, only while this panel is on screen and the timer runs.
  clearTimeout(state.tick);
  if (f.running) {
    const tick = () => {
      if (!clock.isConnected) return;
      clock.textContent = formatClock(remainingMs(f, s.focus, Date.now()));
      state.tick = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    state.tick = setTimeout(tick, 1000 - (now % 1000) + 5);
  }

  const todayCount = f.today.date === dateKey(now) ? f.today.count : 0;
  const timer = h(
    'div',
    { class: 'card timer', 'data-running': String(f.running) },
    h('span', { class: 'badge' }, icon(f.phase === 'work' ? 'timer' : 'wind', 14), PHASE_LABEL[f.phase]),
    clock,
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary', type: 'button', onclick: () => void toggleTimer() }, icon(f.running ? 'pause' : 'play'), f.running ? 'Pause' : 'Start'),
      iconButton('rotate-ccw', 'Reset timer', () => void resetTimer(), 'btn btn-outline btn-icon'),
      iconButton('skip-forward', 'Skip to next phase', () => void skipPhase(), 'btn btn-outline btn-icon'),
    ),
    h('div', { class: 'small muted bk-num' }, `${todayCount} focus session${todayCount === 1 ? '' : 's'} today, ${s.focus.work}/${s.focus.short}/${s.focus.long} min`),
  );

  const quotes = s.quotes.filter(Boolean);
  const quote = quotes.length ? h('blockquote', { class: 'quote' }, quotes[state.quote % quotes.length]) : null;

  const breathe = h('button', { class: 'btn btn-outline', type: 'button', onclick: () => openBreathing(ctx.root, s.breathing) },
    icon('wind'), `Breathing break (${s.breathing.seconds}s)`);

  mount(slots.timer, timer);
  mount(slots.quote, quote);
  mount(slots.breathe, breathe);
  const key = `${s.musicUrl}|${state.playerLoaded}|${state.cspBlocked}`;
  if (key !== playerKey) {
    playerKey = key;
    mount(slots.player, renderPlayer(ctx));
  }
  return rootEl;
}

function renderPlayer(ctx: UiCtx): HTMLElement {
  const url = ctx.engine.currentSettings.musicUrl;
  const embed = url ? toEmbed(url) : null;
  if (!embed) {
    const input = h('input', { class: 'input', placeholder: 'Paste a Spotify, YouTube or Apple Music link', 'aria-label': 'Playlist link',
      onkeydown: (e: KeyboardEvent) => e.stopPropagation() });
    const err = h('div', { class: 'small danger', hidden: true });
    return h('div', { class: 'card stack', style: 'gap:8px' },
      h('div', { class: 'row' }, icon('music'), h('h3', null, 'Study music')),
      input, err,
      h('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: async () => {
        if (!toEmbed(input.value)) {
          err.hidden = false;
          err.textContent = 'That link isn’t a Spotify, YouTube or Apple Music playlist, album or video.';
          return;
        }
        await patchSettings({ musicUrl: input.value.trim() });
      } }, 'Save playlist'));
  }
  const area = h('div', { class: 'player' });
  if (state.playerLoaded) {
    if (state.cspBlocked) {
      area.append(h('p', { class: 'small muted' }, 'This site blocks embedded players. ',
        h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); ctx.openPage('planner', 'focus'); } }, 'Play it in the Bookie planner instead.')));
    } else {
      const frame = h('iframe', {
        src: embed.src,
        height: embed.height,
        loading: 'lazy',
        allow: 'autoplay; encrypted-media; picture-in-picture',
        referrerpolicy: 'strict-origin-when-cross-origin',
        title: 'Study music player',
      });
      // LMS pages can forbid third-party frames with CSP; offer the planner page instead.
      const onViolation = (e: SecurityPolicyViolationEvent) => {
        if (e.blockedURI.includes(new URL(embed.src).hostname)) {
          state.cspBlocked = true;
          ctx.rerender();
        }
      };
      document.addEventListener('securitypolicyviolation', onViolation, { once: true });
      area.append(frame);
    }
  } else {
    area.append(h('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: () => { state.playerLoaded = true; ctx.rerender(); } },
      icon('play', 14), `Load ${embed.provider === 'apple' ? 'Apple Music' : embed.provider === 'spotify' ? 'Spotify' : 'YouTube'} player`));
  }
  return h('div', { class: 'card stack', style: 'gap:8px' },
    h('div', { class: 'row' }, icon('music'), h('h3', { class: 'grow' }, 'Study music'),
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { state.playerLoaded = false; void patchSettings({ musicUrl: '' }); } }, 'Change')),
    area);
}
