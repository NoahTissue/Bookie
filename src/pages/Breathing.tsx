import { useEffect, useState } from 'preact/hooks';
import type { Settings } from '../core/storage';

/** The Breathing Break for extension pages (LMS pages use features/focus/breathing.ts). */
export function Breathing({ opts, onClose }: { opts: Settings['breathing']; onClose: () => void }) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const start = performance.now();
    let t: ReturnType<typeof setTimeout>;
    const tick = () => { setElapsed((performance.now() - start) / 1000); t = setTimeout(tick, 250); };
    tick();
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.preventDefault(); // in the popup, Escape would otherwise close the whole popup
      onClose();
    };
    addEventListener('keydown', esc);
    return () => { clearTimeout(t); removeEventListener('keydown', esc); };
  }, []);
  const cycle = Math.max(1, opts.inhale + opts.hold + opts.exhale);
  const t = elapsed % cycle;
  const left = Math.max(0, Math.ceil(opts.seconds - elapsed));
  const phase = left === 0 ? 'Nice. Back to it.' : t < opts.inhale ? 'Breathe in' : t < opts.inhale + opts.hold ? 'Hold' : 'Breathe out';
  const inPct = (opts.inhale / cycle) * 100;
  const holdPct = ((opts.inhale + opts.hold) / cycle) * 100;
  return (
    <div class="bk-enter fixed inset-0 z-50 grid place-items-center bg-[color-mix(in_srgb,var(--bk-bg)_96%,transparent)]" role="dialog" aria-modal="true" aria-label="Breathing break">
      <style>{`@keyframes bk-breathe{0%{transform:scale(.6)}${inPct}%{transform:scale(1)}${holdPct}%{transform:scale(1)}100%{transform:scale(.6)}}
.bk-breathe{animation:bk-breathe ${cycle}s cubic-bezier(.5,0,.5,1) infinite}@media (prefers-reduced-motion:reduce){.bk-breathe{animation:none;transform:scale(.8)}}`}</style>
      <div class="flex flex-col items-center gap-6 text-center">
        <div class="bk-breathe size-48 rounded-full border-2 border-bk-accent" style="background:radial-gradient(circle,var(--bk-accent-soft),transparent 70%)" aria-hidden="true" />
        <p class="text-[20px] font-semibold" aria-live="polite">{phase}</p>
        <p class="text-bk-muted tabular-nums">{left}s left</p>
        <button type="button" class="btn" data-variant="outline" autoFocus onClick={onClose}>{left ? 'End break' : 'Close'}</button>
      </div>
    </div>
  );
}
