import { h } from '../../ui/h';

export interface BreathingOptions { seconds: number; inhale: number; hold: number; exhale: number }

/**
 * Breathing Break modal. The circle is a pure CSS animation whose keyframes are generated
 * from the user's inhale/hold/exhale timing. Reduced-motion users get a text countdown.
 */
export function openBreathing(root: ShadowRoot | HTMLElement, opts: BreathingOptions): () => void {
  const cycle = Math.max(1, opts.inhale + opts.hold + opts.exhale);
  const inPct = (opts.inhale / cycle) * 100;
  const holdPct = ((opts.inhale + opts.hold) / cycle) * 100;
  const style = h('style', null, `@keyframes bk-breathe{0%{transform:scale(.6)}${inPct.toFixed(1)}%{transform:scale(1)}${holdPct.toFixed(1)}%{transform:scale(1)}100%{transform:scale(.6)}}
.breath-circle{animation:bk-breathe ${cycle}s var(--ease-in-out-3) infinite}`);
  const phase = h('div', { class: 'title', 'aria-live': 'polite' }, 'Breathe in');
  const remain = h('div', { class: 'bk-num muted' });
  const done = h('button', { class: 'btn btn-outline', type: 'button', onclick: () => close() }, 'End break');
  const modal = h(
    'div',
    { class: 'breath', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Breathing break', onkeydown: (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      else if (e.key === 'Tab') e.preventDefault(); // one control: keep focus on it
    } },
    style,
    h('div', { class: 'breath-box' }, h('div', { class: 'breath-circle', 'aria-hidden': 'true' }), phase, remain, done),
  );
  root.append(modal);
  done.focus();

  const started = performance.now();
  let timer: ReturnType<typeof setTimeout>;
  const tick = () => {
    if (!modal.isConnected) return; // the sidebar was removed
    const elapsed = (performance.now() - started) / 1000;
    const left = Math.max(0, Math.ceil(opts.seconds - elapsed));
    const t = elapsed % cycle;
    phase.textContent = t < opts.inhale ? 'Breathe in' : t < opts.inhale + opts.hold ? 'Hold' : 'Breathe out';
    remain.textContent = `${left}s left`;
    if (left <= 0) {
      phase.textContent = 'Nice. Back to it.';
      done.textContent = 'Close';
      return;
    }
    timer = setTimeout(tick, 250);
  };
  tick();

  function close() {
    clearTimeout(timer);
    modal.remove();
  }
  return close;
}
