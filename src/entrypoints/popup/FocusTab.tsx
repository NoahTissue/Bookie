import { useEffect, useState } from 'preact/hooks';
import { patchSettings, type FocusState, type Settings } from '../../core/storage';
import { dateKey } from '../../core/util';
import { resetTimer, skipPhase, toggleTimer } from '../../features/focus/controller';
import { toEmbed } from '../../features/focus/embeds';
import { formatClock, PHASE_LABEL, remainingMs } from '../../features/focus/pomodoro';
import { Icon, openPage } from '../../pages/components';
import { PRESETS } from './model';

export function FocusTab({ settings, focus, now, onBreathe }: { settings: Settings; focus: FocusState; now: number; onBreathe: () => void }) {
  const [link, setLink] = useState(settings.musicUrl);
  // Saved elsewhere while this is open: show that, so Save can't put the old link back.
  useEffect(() => setLink(settings.musicUrl), [settings.musicUrl]);
  const bad = !!link.trim() && !toEmbed(link);
  const sessions = focus.today.date === dateKey(now) ? focus.today.count : 0;
  const f = settings.focus;

  const preset = async (p: (typeof PRESETS)[number]) => {
    await patchSettings({ focus: { ...f, work: p.work, short: p.short, long: p.long } });
    // A running session keeps its end time; a stopped one shows the new length right away.
    if (!focus.running) await resetTimer();
  };

  return (
    <>
      <section class="card shrink-0 items-center gap-3 p-5">
        <span class={`badge ${focus.running ? 'bk-pulse' : ''}`} style="background:var(--bk-accent-soft);color:var(--bk-accent)">{PHASE_LABEL[focus.phase]}</span>
        <span class="text-[64px] leading-none font-semibold tracking-[-2px] tabular-nums" role="timer" aria-live="off">{formatClock(remainingMs(focus, f, now))}</span>
        <div class="flex gap-2">
          <button type="button" class="btn w-32" onClick={() => void toggleTimer()}><Icon name={focus.running ? 'pause' : 'play'} />{focus.running ? 'Pause' : 'Start'}</button>
          <button type="button" class="btn" data-variant="outline" data-size="icon" aria-label="Reset timer" onClick={() => void resetTimer()}><Icon name="rotate-ccw" /></button>
          <button type="button" class="btn" data-variant="outline" data-size="icon" aria-label="Skip to next phase" onClick={() => void skipPhase()}><Icon name="skip-forward" /></button>
        </div>
        <div class="flex gap-2" role="group" aria-label="Focus and break minutes">
          {PRESETS.map((p) => {
            const on = f.work === p.work && f.short === p.short;
            return <button key={p.label} type="button" class="btn tabular-nums" data-variant={on ? 'secondary' : 'ghost'} data-size="sm" aria-pressed={on} onClick={() => void preset(p)}>{p.label}</button>;
          })}
        </div>
        <span class="text-[13px] text-bk-muted tabular-nums">{sessions} session{sessions === 1 ? '' : 's'} today</span>
      </section>
      <button type="button" class="btn shrink-0" data-variant="outline" onClick={onBreathe}><Icon name="wind" />Breathing break ({settings.breathing.seconds}s)</button>
      <form class="card shrink-0 gap-2 p-4" onSubmit={(e) => { e.preventDefault(); if (!bad) void patchSettings({ musicUrl: link.trim() }); }}>
        <h2 class="flex items-center gap-2 text-base"><Icon name="music" />Study playlist</h2>
        <div class="flex gap-2">
          <input class="input min-w-0 flex-1" placeholder="Spotify, YouTube or Apple Music link" aria-label="Playlist link" value={link} onInput={(e) => setLink((e.target as HTMLInputElement).value)} />
          <button type="submit" class="btn" data-variant="outline" disabled={bad || link.trim() === settings.musicUrl}>Save</button>
        </div>
        {bad ? <p class="text-[13px] text-bk-danger">That link isn’t a Spotify, YouTube or Apple Music playlist, album or video.</p> : null}
        {settings.musicUrl ? <button type="button" class="btn self-start" data-variant="ghost" data-size="sm" onClick={() => openPage('planner', 'focus')}><Icon name="play" size={14} />Open player</button> : null}
      </form>
    </>
  );
}
