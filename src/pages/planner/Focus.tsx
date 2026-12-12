import { useEffect, useState } from 'preact/hooks';
import { focusItem, patchSettings, type Settings } from '../../core/storage';
import { dateKey } from '../../core/util';
import { resetTimer, skipPhase, toggleTimer } from '../../features/focus/controller';
import { toEmbed } from '../../features/focus/embeds';
import { formatClock, PHASE_LABEL, remainingMs } from '../../features/focus/pomodoro';
import { Breathing } from '../Breathing';
import { Icon } from '../components';
import { useItem, useNow } from '../hooks';
import { PageHeader } from '../Layout';

export function Focus({ settings }: { settings: Settings }) {
  const focus = useItem(focusItem);
  const now = useNow(1000, !!focus?.running);
  const [breathing, setBreathing] = useState(false);
  const [quote] = useState(() => Math.floor(Math.random() * 1000));
  const quotes = settings.quotes.filter(Boolean);
  const sessions = focus?.today.date === dateKey(now) ? focus.today.count : 0;

  return (
    <>
      <PageHeader title="Focus" description="A Pomodoro timer that keeps running when this tab is closed, a breathing break, and your own study playlist." />
      <div class="grid gap-4 lg:grid-cols-[1fr_360px]">
        <section class="card items-center gap-4 p-8">
          <span class="badge" data-variant="secondary">{PHASE_LABEL[focus?.phase ?? 'work']}</span>
          <span class="text-[72px] leading-none font-semibold tracking-[-2px] tabular-nums" role="timer" aria-live="off">
            {focus ? formatClock(remainingMs(focus, settings.focus, now)) : '--:--'}
          </span>
          <div class="flex gap-2">
            <button type="button" class="btn" data-size="lg" onClick={() => void toggleTimer()}><Icon name={focus?.running ? 'pause' : 'play'} />{focus?.running ? 'Pause' : 'Start'}</button>
            <button type="button" class="btn" data-variant="outline" data-size="icon-lg" aria-label="Reset" onClick={() => void resetTimer()}><Icon name="rotate-ccw" /></button>
            <button type="button" class="btn" data-variant="outline" data-size="icon-lg" aria-label="Skip to next phase" onClick={() => void skipPhase()}><Icon name="skip-forward" /></button>
          </div>
          <p class="text-bk-muted tabular-nums">{sessions} session{sessions === 1 ? '' : 's'} today. Focus {settings.focus.work} min, breaks {settings.focus.short}/{settings.focus.long} min.</p>
          {quotes.length ? <blockquote class="max-w-[52ch] text-center text-bk-muted italic">{quotes[quote % quotes.length]}</blockquote> : null}
          <button type="button" class="btn" data-variant="outline" onClick={() => setBreathing(true)}><Icon name="wind" />Breathing break ({settings.breathing.seconds}s)</button>
        </section>
        <div class="flex flex-col gap-4">
          <Music url={settings.musicUrl} />
          <Quotes quotes={settings.quotes} />
        </div>
      </div>
      {breathing ? <Breathing opts={settings.breathing} onClose={() => setBreathing(false)} /> : null}
    </>
  );
}

function Music({ url }: { url: string }) {
  const [draft, setDraft] = useState(url);
  const [loaded, setLoaded] = useState(false);
  const embed = toEmbed(url);
  return (
    <section class="card gap-3 p-4">
      <h2 class="flex items-center gap-2 text-base"><Icon name="music" />Study music</h2>
      <form class="flex gap-2" onSubmit={(e) => { e.preventDefault(); void patchSettings({ musicUrl: draft.trim() }); setLoaded(false); }}>
        <input class="input flex-1" placeholder="Spotify, YouTube or Apple Music link" aria-label="Playlist link" value={draft} onInput={(e) => setDraft((e.target as HTMLInputElement).value)} />
        <button type="submit" class="btn" data-variant="outline">Save</button>
      </form>
      {draft && !toEmbed(draft) ? <p class="text-xs text-bk-danger">That link isn’t a Spotify, YouTube or Apple Music playlist, album or video.</p> : null}
      {embed ? (loaded ? (
        <iframe src={embed.src} height={embed.height} class="w-full rounded-card border-0 bg-bk-surface-2" title="Study music player" loading="lazy"
          allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" />
      ) : (
        <button type="button" class="btn" data-variant="outline" onClick={() => setLoaded(true)}><Icon name="play" size={14} />Load player</button>
      )) : <p class="text-xs text-bk-muted">The player only loads when you ask, so nothing contacts these services until then.</p>}
    </section>
  );
}

function Quotes({ quotes }: { quotes: string[] }) {
  const [text, setText] = useState(quotes.join('\n'));
  useEffect(() => setText(quotes.join('\n')), [quotes.join('\n')]);
  return (
    <section class="card gap-2 p-4">
      <h2 class="flex items-center gap-2 text-base"><Icon name="quote" />Motivation quotes</h2>
      <textarea class="textarea min-h-[140px]" aria-label="Quotes, one per line" value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)}
        onBlur={() => void patchSettings({ quotes: text.split('\n').map((q) => q.trim()).filter(Boolean).slice(0, 200) })} />
      <p class="text-xs text-bk-muted">One per line. Saved when you click away.</p>
    </section>
  );
}
