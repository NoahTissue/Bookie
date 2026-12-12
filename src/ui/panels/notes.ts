import type { Deck, Note } from '../../core/idb';
import { uid } from '../../core/util';
import { cardsFromNote, importCards, quizChoices, review, studyQueue, type Flashcard } from '../../features/notes/flashcards';
import { renderMarkdown } from '../../features/notes/markdown';
import { createSaver } from '../../features/notes/saver';
import { decksApi, notesApi } from '../../features/notes/remote';
import type { UiCtx } from '../context';
import { h, icon, iconButton } from '../h';

type Mode = 'list' | 'edit' | 'study' | 'import';
const state: {
  courseKey: string | null;
  notes: Note[] | null;
  decks: Deck[] | null;
  mode: Mode;
  noteId: string | null;
  preview: boolean;
  study: { queue: Flashcard[]; i: number; flipped: boolean; quiz: boolean; deckId: string | null; right: number };
  error: string | null;
} = {
  courseKey: null,
  notes: null,
  decks: null,
  mode: 'list',
  noteId: null,
  preview: false,
  study: { queue: [], i: 0, flipped: false, quiz: false, deckId: null, right: 0 },
  error: null,
};

async function load(ctx: UiCtx, key: string) {
  try {
    const [notes, decks] = await Promise.all([notesApi.list(key), decksApi.list(key)]);
    state.notes = notes;
    state.decks = decks;
    state.error = null;
  } catch (e) {
    state.error = (e as Error).message;
    state.notes = [];
    state.decks = [];
  }
  ctx.rerender();
}

export function renderNotes(ctx: UiCtx): HTMLElement {
  const course = ctx.currentCourse();
  const key = state.courseKey ?? course?.key ?? 'general';
  if (state.courseKey !== key || state.notes === null) {
    state.courseKey = key;
    state.notes = null;
    void load(ctx, key);
  }
  const options = [{ key: 'general', name: 'General' }, ...ctx.courses.map((c) => ({ key: c.key, name: c.name }))];
  const select = h('select', { class: 'select', 'aria-label': 'Course for notes', onchange: () => {
    state.courseKey = select.value;
    state.notes = null;
    state.mode = 'list';
    ctx.rerender();
  } }, options.map((o) => h('option', { value: o.key, selected: o.key === key }, o.name)));

  let body: HTMLElement;
  if (state.error) body = h('p', { class: 'danger small' }, state.error);
  else if (state.notes === null) body = h('p', { class: 'muted' }, 'Loading notes…');
  else if (state.mode === 'edit') body = renderEditor(ctx, key, options.find((o) => o.key === key)?.name);
  else if (state.mode === 'study') body = renderStudy(ctx);
  else if (state.mode === 'import') body = renderImport(ctx, key);
  else body = renderList(ctx, key);

  return h('div', { class: 'stack' }, select, body);
}

function allCards(): Flashcard[] {
  const fromNotes = (state.notes ?? []).flatMap((n) =>
    cardsFromNote(n.body).map((c, i) => ({ id: `${n.id}:${i}`, front: c.front, back: c.back, box: 0 })),
  );
  return [...fromNotes, ...(state.decks ?? []).flatMap((d) => d.cards)];
}

function renderList(ctx: UiCtx, key: string): HTMLElement {
  const notes = state.notes ?? [];
  const cards = allCards();
  const newNote = async () => {
    const n: Note = { id: uid('n_'), courseKey: key, title: 'Untitled', body: '', updatedAt: Date.now() };
    await notesApi.put(n);
    state.notes = [n, ...notes];
    state.noteId = n.id;
    state.mode = 'edit';
    state.preview = false;
    ctx.rerender();
  };
  return h(
    'div',
    { class: 'stack' },
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: newNote }, icon('plus', 14), 'New note'),
      h('button', { class: 'btn btn-outline btn-sm', type: 'button', disabled: !cards.length, onclick: () => startStudy(ctx, cards, false) },
        icon('layers', 14), `Study ${cards.length} card${cards.length === 1 ? '' : 's'}`),
      iconButton('upload', 'Import flashcards (CSV or Quizlet)', () => { state.mode = 'import'; ctx.rerender(); }, 'btn btn-ghost btn-icon btn-sm'),
    ),
    notes.length
      ? h('div', { class: 'task-list' }, notes.map((n) =>
          h('button', { class: 'task', type: 'button', style: 'border:0;border-top:1px solid var(--bk-border);background:transparent;width:100%;text-align:left;cursor:pointer',
            onclick: () => { state.noteId = n.id; state.mode = 'edit'; state.preview = true; ctx.rerender(); } },
            icon('notebook-pen', 14),
            h('span', { class: 'grow' }, h('span', { class: 'task-title' }, n.title || 'Untitled'),
              h('div', { class: 'task-meta bk-num' }, new Date(n.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
                cardsFromNote(n.body).length ? ` · ${cardsFromNote(n.body).length} cards` : '')))))
      : h('div', { class: 'empty' }, icon('notebook-pen', 20),
          h('p', null, 'Notes stay on this device. Write “term :: definition” on a line to make a flashcard.')),
    (state.decks ?? []).length
      ? h('div', { class: 'small muted' }, `${state.decks!.length} imported deck${state.decks!.length === 1 ? '' : 's'}: `,
          state.decks!.map((d) => h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => startStudy(ctx, d.cards, false, d.id) }, `${d.name} (${d.cards.length})`)))
      : null,
  );
}

const saver = createSaver<Note>((n) => notesApi.put(n));

function renderEditor(ctx: UiCtx, key: string, courseName?: string): HTMLElement {
  const note = (state.notes ?? []).find((n) => n.id === state.noteId);
  if (!note) {
    state.mode = 'list';
    return renderList(ctx, key);
  }
  const status = h('span', { class: 'small muted', 'aria-live': 'polite' }, 'Saved');
  const onEdit = () => {
    status.textContent = 'Saving…';
    note.updatedAt = Date.now();
    note.courseName = courseName;
    saver.save(note, (ok) => (status.textContent = ok ? 'Saved' : 'Couldn’t save. Reload the page and try again.'));
  };
  const title = h('input', { class: 'input', value: note.title, 'aria-label': 'Note title', maxlength: 200,
    onkeydown: (e: KeyboardEvent) => e.stopPropagation(),
    oninput: () => { note.title = title.value; onEdit(); } });
  const area = h('textarea', { class: 'textarea', rows: 14, 'aria-label': 'Note (Markdown)', placeholder: '# Lecture 12\n- Key idea\nmitosis :: cell division into two identical cells',
    onkeydown: (e: KeyboardEvent) => e.stopPropagation(),
    oninput: () => { note.body = area.value; onEdit(); } });
  area.value = note.body;
  const preview = h('div', { class: 'card md', html: renderMarkdown(note.body) || '<p class="muted">Nothing yet.</p>' });

  return h(
    'div',
    { class: 'stack' },
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { saver.cancel(note.id); void notesApi.put({ ...note, updatedAt: Date.now() }); state.mode = 'list'; ctx.rerender(); } }, icon('chevron-left'), 'Notes'),
      h('span', { class: 'grow' }),
      status,
      h('div', { class: 'tabs', role: 'tablist', style: `width:150px;--n:2;--i:${state.preview ? 1 : 0}` },
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(!state.preview), onclick: () => { state.preview = false; ctx.rerender(); } }, 'Write'),
        h('button', { type: 'button', role: 'tab', 'aria-selected': String(state.preview), onclick: () => { state.preview = true; ctx.rerender(); } }, 'Preview')),
    ),
    title,
    state.preview ? preview : area,
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-ghost btn-sm danger', type: 'button', onclick: async () => {
        saver.cancel(note.id);
        await notesApi.remove(note.id);
        state.notes = (state.notes ?? []).filter((n) => n.id !== note.id);
        state.mode = 'list';
        ctx.rerender();
      } }, icon('trash-2', 14), 'Delete note')),
  );
}

function startStudy(ctx: UiCtx, cards: Flashcard[], quiz: boolean, deckId: string | null = null) {
  state.study = { queue: studyQueue(cards, Date.now() % 997), i: 0, flipped: false, quiz, deckId, right: 0 };
  state.mode = 'study';
  ctx.rerender();
}

function renderStudy(ctx: UiCtx): HTMLElement {
  const st = state.study;
  const card = st.queue[st.i];
  const header = h('div', { class: 'row' },
    h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { state.mode = 'list'; ctx.rerender(); } }, icon('chevron-left'), 'Done'),
    h('span', { class: 'grow' }),
    h('div', { class: 'tabs', style: `width:150px;--n:2;--i:${st.quiz ? 1 : 0}` },
      h('button', { type: 'button', 'aria-selected': String(!st.quiz), onclick: () => { st.quiz = false; ctx.rerender(); } }, 'Flip'),
      h('button', { type: 'button', 'aria-selected': String(st.quiz), onclick: () => { st.quiz = true; ctx.rerender(); } }, 'Quiz')));
  if (!card) {
    return h('div', { class: 'stack' }, header, h('div', { class: 'card' },
      h('strong', { class: 'bk-num' }, `Deck finished: ${st.right} of ${st.queue.length} right.`),
      h('div', { style: 'margin-top:8px' }, h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => startStudy(ctx, st.queue, st.quiz, st.deckId) }, 'Study again'))));
  }
  const next = async (knew: boolean) => {
    const updated = review(card, knew, Date.now());
    st.queue[st.i] = updated;
    if (knew) st.right++;
    if (st.deckId) {
      const deck = state.decks?.find((d) => d.id === st.deckId);
      if (deck) {
        deck.cards = deck.cards.map((c) => (c.id === updated.id ? updated : c));
        deck.updatedAt = Date.now();
        void decksApi.put(deck);
      }
    }
    st.i++;
    st.flipped = false;
    ctx.rerender();
  };
  const progress = h('div', { class: 'small muted bk-num' }, `Card ${st.i + 1} of ${st.queue.length}`);
  if (st.quiz) {
    const choices = quizChoices(card, st.queue, st.i + 7);
    const feedback = h('div', { class: 'small', 'aria-live': 'polite' });
    return h('div', { class: 'stack' }, header, progress,
      h('div', { class: 'card', style: 'font-size:15px;font-weight:500' }, card.front),
      h('div', { class: 'stack', style: 'gap:6px' }, choices.map((c) =>
        h('button', { class: 'btn btn-outline', type: 'button', style: 'justify-content:flex-start;height:auto;min-height:36px;padding:8px 12px;white-space:normal;text-align:left',
          onclick: (e: MouseEvent) => {
            const ok = c === card.back;
            (e.currentTarget as HTMLElement).style.borderColor = ok ? 'var(--bk-success)' : 'var(--bk-danger)';
            feedback.textContent = ok ? 'Correct' : `Answer: ${card.back}`;
            feedback.className = `small ${ok ? 'success' : 'danger'}`;
            setTimeout(() => void next(ok), ok ? 500 : 1400);
          } }, c))),
      feedback);
  }
  const flip = h('div', { class: 'flash', 'data-flipped': String(st.flipped), role: 'button', tabindex: 0, 'aria-label': st.flipped ? `Answer: ${card.back}` : `Question: ${card.front}. Press Space to flip.`,
    onclick: () => { st.flipped = !st.flipped; flip.dataset.flipped = String(st.flipped); },
    onkeydown: (e: KeyboardEvent) => {
      e.stopPropagation();
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); st.flipped = !st.flipped; flip.dataset.flipped = String(st.flipped); }
      if (e.key === 'ArrowRight') void next(true);
      if (e.key === 'ArrowLeft') void next(false);
    } },
    h('div', { class: 'flash-inner' }, h('div', { class: 'flash-face' }, card.front), h('div', { class: 'flash-face flash-back' }, card.back)));
  queueMicrotask(() => flip.focus());
  return h('div', { class: 'stack' }, header, progress, flip,
    h('div', { class: 'row' },
      h('button', { class: 'btn btn-outline grow', type: 'button', onclick: () => void next(false) }, 'Missed it ', h('span', { class: 'kbd' }, '←')),
      h('button', { class: 'btn btn-primary grow', type: 'button', onclick: () => void next(true) }, 'Knew it ', h('span', { class: 'kbd' }, '→'))));
}

function renderImport(ctx: UiCtx, key: string): HTMLElement {
  const name = h('input', { class: 'input', placeholder: 'Deck name', value: 'Imported deck', 'aria-label': 'Deck name', onkeydown: (e: KeyboardEvent) => e.stopPropagation() });
  const area = h('textarea', { class: 'textarea', rows: 10, 'aria-label': 'Cards to import',
    placeholder: 'Paste from Quizlet (Export → copy) or CSV:\nmitosis\tcell division\nosmosis,"water moving across a membrane"',
    onkeydown: (e: KeyboardEvent) => e.stopPropagation(), oninput: () => updateCount() });
  const sep = h('select', { class: 'select input-sm', 'aria-label': 'Between term and definition', onchange: () => updateCount() },
    h('option', { value: 'auto' }, 'Detect separator'), h('option', { value: 'tab' }, 'Tab (Quizlet default)'),
    h('option', { value: 'comma' }, 'Comma (CSV)'), h('option', { value: ' - ' }, 'Dash ( - )'));
  const count = h('span', { class: 'small muted bk-num' }, '0 cards');
  const updateCount = () => {
    const n = importCards(area.value, { termSep: sep.value }).length;
    count.textContent = `${n} card${n === 1 ? '' : 's'}`;
  };
  return h('div', { class: 'stack' },
    h('div', { class: 'row' }, h('button', { class: 'btn btn-ghost btn-sm', type: 'button', onclick: () => { state.mode = 'list'; ctx.rerender(); } }, icon('chevron-left'), 'Notes')),
    h('h3', null, 'Import flashcards'),
    name, sep, area,
    h('div', { class: 'row' }, count, h('span', { class: 'grow' }),
      h('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: async () => {
        const cards = importCards(area.value, { termSep: sep.value });
        if (!cards.length) { ctx.toast('No cards found. Put one term and definition per line.'); return; }
        const deck: Deck = { id: uid('d_'), courseKey: key, name: name.value.trim() || 'Imported deck', updatedAt: Date.now(),
          cards: cards.map((c) => ({ id: uid('c_'), front: c.front.slice(0, 5000), back: c.back.slice(0, 5000), box: 0 })) };
        await decksApi.put(deck);
        state.decks = [deck, ...(state.decks ?? [])];
        state.mode = 'list';
        ctx.toast(`Imported ${cards.length} cards`);
        ctx.rerender();
      } }, 'Import')));
}
