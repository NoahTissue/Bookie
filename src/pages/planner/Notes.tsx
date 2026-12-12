import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Deck, Note } from '../../core/idb';
import type { Course } from '../../core/types';
import { uid } from '../../core/util';
import { cardsFromNote, exportCardsTsv, importCards, quizChoices, review, studyQueue, type Flashcard } from '../../features/notes/flashcards';
import { renderMarkdown } from '../../features/notes/markdown';
import { createSaver } from '../../features/notes/saver';
import { decksApi, notesApi } from '../../features/notes/store';
import { Empty, Icon, Segmented } from '../components';
import { PageHeader } from '../Layout';

type Mode = 'write' | 'study' | 'import';

export function Notes({ courses }: { courses: Course[] }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [decks, setDecks] = useState<Deck[]>([]);
  const [filter, setFilter] = useState('all');
  const [mode, setMode] = useState<Mode>('write');
  const [activeId, setActiveId] = useState<string | null>(() => location.hash.split('/')[1] ?? null);
  const [saved, setSaved] = useState('Saved');

  const reload = async () => {
    const [n, d] = await Promise.all([notesApi.list(), decksApi.list()]);
    setNotes(n);
    setDecks(d);
  };
  useEffect(() => void reload(), []);

  const visible = notes.filter((n) => filter === 'all' || n.courseKey === filter);
  const active = notes.find((n) => n.id === activeId) ?? null;
  const courseName = (key: string) => (key === 'general' ? 'General' : courses.find((c) => c.key === key)?.name ?? 'Other course');

  const saver = useMemo(() => createSaver<Note>((n) => notesApi.put(n)), []);
  useEffect(() => {
    // The palette can point an already-open Notes view at another note.
    const onHash = () => {
      const id = location.hash.split('/')[1];
      if (id) setActiveId(id);
    };
    addEventListener('hashchange', onHash);
    addEventListener('pagehide', saver.flush);
    return () => {
      removeEventListener('hashchange', onHash);
      removeEventListener('pagehide', saver.flush);
      saver.flush();
    };
  }, []);
  const edit = (patch: Partial<Note>) => {
    if (!active) return;
    const next = { ...active, ...patch, updatedAt: Date.now() };
    setNotes(notes.map((n) => (n.id === next.id ? next : n)));
    setSaved('Saving…');
    saver.save(next, (ok) => setSaved(ok ? 'Saved' : 'Couldn’t save. Try again.'));
  };
  const create = async () => {
    const key = filter === 'all' ? 'general' : filter;
    const n: Note = { id: uid('n_'), courseKey: key, courseName: courseName(key), title: 'Untitled', body: '', updatedAt: Date.now() };
    await notesApi.put(n);
    setNotes([n, ...notes]);
    setActiveId(n.id);
    setMode('write');
  };

  const cards: Flashcard[] = [
    ...visible.flatMap((n) => cardsFromNote(n.body).map((c, i) => ({ id: `${n.id}:${i}`, ...c, box: 0 }))),
    ...decks.filter((d) => filter === 'all' || d.courseKey === filter).flatMap((d) => d.cards),
  ];

  return (
    <>
      <PageHeader
        title="Notes & flashcards"
        description="Markdown notes per course, stored only in this browser. Write “term :: definition” on its own line to make a flashcard."
        actions={<Segmented<Mode> label="Mode" value={mode} onChange={setMode} options={[{ id: 'write', label: 'Write' }, { id: 'study', label: `Study (${cards.length})` }, { id: 'import', label: 'Import cards' }]} />}
      />
      <div class="mb-4 flex flex-wrap gap-2">
        <select class="select w-64" aria-label="Course" value={filter} onChange={(e) => setFilter((e.target as HTMLSelectElement).value)}>
          <option value="all">All courses</option>
          <option value="general">General</option>
          {courses.map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}
        </select>
        <button type="button" class="btn" onClick={() => void create()}><Icon name="plus" size={14} />New note</button>
      </div>

      {mode === 'study' ? <Study cards={cards} decks={decks} onDeckChange={() => void reload()} /> :
        mode === 'import' ? <Import courseKey={filter === 'all' ? 'general' : filter} onDone={() => { void reload(); setMode('study'); }} /> : (
        <div class="grid gap-4 lg:grid-cols-[240px_1fr]">
          <ul class="card max-h-[70vh] gap-0 overflow-auto p-0" aria-label="Notes">
            {visible.length ? visible.map((n) => (
              <li key={n.id}>
                <button type="button" onClick={() => setActiveId(n.id)} aria-current={n.id === activeId}
                  class={`flex w-full flex-col items-start border-t border-bk-border px-3 py-2 text-left first:border-t-0 hover:bg-bk-surface-2 ${n.id === activeId ? 'bg-bk-accent-soft' : ''}`}>
                  <span class="w-full truncate font-medium">{n.title || 'Untitled'}</span>
                  <span class="w-full truncate text-xs text-bk-muted">{courseName(n.courseKey)} · {new Date(n.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                </button>
              </li>
            )) : <li class="p-4 text-bk-muted">No notes yet.</li>}
          </ul>
          {active ? (
            <div class="flex flex-col gap-3">
              <div class="flex items-center gap-2">
                <input class="input flex-1 text-base font-semibold" aria-label="Note title" value={active.title} onInput={(e) => edit({ title: (e.target as HTMLInputElement).value.slice(0, 200) })} />
                <span class="text-xs text-bk-muted" aria-live="polite">{saved}</span>
                <button type="button" class="btn" data-variant="ghost" data-size="icon-sm" aria-label="Delete note"
                  onClick={async () => { saver.cancel(active.id); await notesApi.remove(active.id); setNotes(notes.filter((n) => n.id !== active.id)); setActiveId(null); }}>
                  <Icon name="trash-2" />
                </button>
              </div>
              <div class="grid gap-3 xl:grid-cols-2">
                <textarea class="textarea min-h-[420px] font-[inherit] leading-relaxed" aria-label="Note (Markdown)" value={active.body}
                  placeholder={'# Lecture 12\n- Key idea\nmitosis :: division into two identical cells'}
                  onInput={(e) => edit({ body: (e.target as HTMLTextAreaElement).value })} />
                <article class="card md max-h-[520px] overflow-auto p-4" aria-label="Preview" dangerouslySetInnerHTML={{ __html: renderMarkdown(active.body) || '<p class="text-bk-muted">Preview appears here.</p>' }} />
              </div>
            </div>
          ) : <Empty icon="notebook-pen">Pick a note or create one. Notes never leave this browser.</Empty>}
        </div>
      )}
    </>
  );
}

function Study({ cards, decks, onDeckChange }: { cards: Flashcard[]; decks: Deck[]; onDeckChange: () => void }) {
  const [quiz, setQuiz] = useState(false);
  const [queue, setQueue] = useState(() => studyQueue(cards, Date.now() % 997));
  const [i, setI] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [right, setRight] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), [i]);
  if (!cards.length) return <Empty icon="layers">No cards yet. Add “term :: definition” lines to a note, or import from Quizlet.</Empty>;
  const card = queue[i];
  const next = async (knew: boolean) => {
    if (!card) return;
    const updated = review(card, knew, Date.now());
    const deck = decks.find((d) => d.cards.some((c) => c.id === card.id));
    if (deck) {
      await decksApi.put({ ...deck, cards: deck.cards.map((c) => (c.id === card.id ? updated : c)), updatedAt: Date.now() });
      onDeckChange();
    }
    if (knew) setRight(right + 1);
    setI(i + 1);
    setFlipped(false);
    setPicked(null);
  };
  const restart = () => { setQueue(studyQueue(cards, Date.now() % 997)); setI(0); setRight(0); };
  return (
    <div class="mx-auto flex max-w-[640px] flex-col gap-4">
      <div class="flex items-center gap-3">
        <Segmented label="Study mode" value={quiz ? 'quiz' : 'flip'} onChange={(v) => setQuiz(v === 'quiz')} options={[{ id: 'flip', label: 'Flip' }, { id: 'quiz', label: 'Quiz' }]} />
        <span class="ml-auto text-bk-muted tabular-nums">{card ? `Card ${i + 1} of ${queue.length}` : ''}</span>
        <button type="button" class="btn" data-variant="ghost" data-size="sm" onClick={() => navigator.clipboard.writeText(exportCardsTsv(cards))}><Icon name="copy" size={14} />Copy as TSV</button>
      </div>
      {!card ? (
        <div class="card flex-row items-center gap-3 p-4">
          <strong class="flex-1 tabular-nums">Done: {right} of {queue.length} right.</strong>
          <button type="button" class="btn" onClick={restart}>Study again</button>
        </div>
      ) : quiz ? (
        <>
          <div class="card p-6 text-[20px] font-semibold">{card.front}</div>
          <div class="grid gap-2">
            {quizChoices(card, queue, i + 7).map((c) => {
              const state = picked === null ? '' : c === card.back ? 'border-bk-success bg-[color-mix(in_srgb,var(--bk-success)_12%,transparent)]' : c === picked ? 'border-bk-danger' : 'opacity-60';
              return (
                <button key={c} type="button" disabled={picked !== null} class={`btn h-auto min-h-10 justify-start py-2 text-left whitespace-normal ${state}`} data-variant="outline"
                  onClick={() => { setPicked(c); setTimeout(() => void next(c === card.back), c === card.back ? 500 : 1400); }}>
                  {c}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <>
          <div ref={ref} tabIndex={0} role="button" aria-label={flipped ? `Answer: ${card.back}` : `Question: ${card.front}. Press Space to flip.`}
            class="card grid min-h-[240px] cursor-pointer place-items-center p-8 text-center text-[20px] transition-colors"
            style={flipped ? 'background:var(--bk-accent-soft)' : undefined}
            onClick={() => setFlipped(!flipped)}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); setFlipped(!flipped); }
              if (e.key === 'ArrowRight') void next(true);
              if (e.key === 'ArrowLeft') void next(false);
            }}>
            {flipped ? card.back : card.front}
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" class="btn" data-variant="outline" onClick={() => void next(false)}>Missed it <span class="kbd">←</span></button>
            <button type="button" class="btn" onClick={() => void next(true)}>Knew it <span class="kbd">→</span></button>
          </div>
        </>
      )}
    </div>
  );
}

function Import({ courseKey, onDone }: { courseKey: string; onDone: () => void }) {
  const [text, setText] = useState('');
  const [name, setName] = useState('Imported deck');
  const [sep, setSep] = useState('auto');
  const parsed = importCards(text, { termSep: sep });
  return (
    <div class="mx-auto flex max-w-[720px] flex-col gap-3">
      <p class="text-bk-muted">In Quizlet, open a set, choose Export, and copy the text. CSV files and “term - definition” lists work too.</p>
      <div class="grid gap-2 sm:grid-cols-[1fr_220px]">
        <input class="input" aria-label="Deck name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <select class="select" aria-label="Separator between term and definition" value={sep} onChange={(e) => setSep((e.target as HTMLSelectElement).value)}>
          <option value="auto">Detect separator</option>
          <option value="tab">Tab (Quizlet default)</option>
          <option value="comma">Comma (CSV)</option>
          <option value=" - ">Dash ( - )</option>
        </select>
      </div>
      <textarea class="textarea min-h-[260px] font-mono text-xs" aria-label="Cards to import" value={text} placeholder={'mitosis\tcell division\nosmosis,"water across a membrane"'}
        onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
      <div class="flex items-center gap-3">
        <span class="text-bk-muted tabular-nums">{parsed.length} cards found</span>
        <button type="button" class="btn ml-auto" disabled={!parsed.length} onClick={async () => {
          await decksApi.put({ id: uid('d_'), courseKey, name: name.trim() || 'Imported deck', updatedAt: Date.now(),
            cards: parsed.map((c) => ({ id: uid('c_'), front: c.front.slice(0, 5000), back: c.back.slice(0, 5000), box: 0 })) });
          onDone();
        }}>Import {parsed.length} cards</button>
      </div>
      {parsed.length ? (
        <div class="card overflow-hidden p-0"><table class="table"><thead><tr><th>Term</th><th>Definition</th></tr></thead>
          <tbody>{parsed.slice(0, 8).map((c, k) => <tr key={k}><td>{c.front}</td><td>{c.back}</td></tr>)}</tbody></table></div>
      ) : null}
    </div>
  );
}
