import type { FocusState, Settings } from '../../core/storage';
import { formatClock, PHASE_LABEL, remainingMs } from '../../features/focus/pomodoro';
import { Icon, openPage } from '../../pages/components';
import type { IconName } from '../../ui/icons';

/** The extras: each one a big tile, out of the way of themes, to-dos and grades. */
export function MoreTab({ settings, focus, now, onFocus, onBreathe }: {
  settings: Settings; focus?: FocusState; now: number; onFocus: () => void; onBreathe: () => void;
}) {
  const timer = focus?.running ? `${PHASE_LABEL[focus.phase]} · ${formatClock(remainingMs(focus, settings.focus, now))}` : `${settings.focus.work} min sessions`;
  const tiles: { f: string; icon: IconName; title: string; sub: string; out?: boolean; run: () => void }[] = [
    { f: 'focus', icon: 'timer', title: 'Focus timer', sub: timer, run: onFocus },
    { f: 'notes', icon: 'notebook-pen', title: 'Notes', sub: 'Notes and flashcards', out: true, run: () => openPage('planner', 'notes') },
    { f: 'planner', icon: 'layout-dashboard', title: 'Planner', sub: 'Plan your week', out: true, run: () => openPage('planner') },
    { f: 'gpa', icon: 'calculator', title: 'GPA', sub: 'Credits and finals', out: true, run: () => openPage('planner', 'grades') },
    { f: 'breathe', icon: 'wind', title: 'Breathe', sub: `${settings.breathing.seconds}s reset`, run: onBreathe },
    { f: 'settings', icon: 'settings', title: 'Settings', sub: 'Everything else', out: true, run: () => openPage('options') },
  ];
  return (
    <div class="bk-more shrink-0">
      {tiles.map((t) => (
        <button key={t.f} type="button" data-f={t.f} onClick={t.run}>
          <span class="bk-more-ic"><Icon name={t.icon} size={20} /></span>
          <strong>{t.title}{t.out ? <Icon name="arrow-up-right" size={13} class="text-bk-muted" /> : null}</strong>
          <small>{t.sub}</small>
        </button>
      ))}
    </div>
  );
}
