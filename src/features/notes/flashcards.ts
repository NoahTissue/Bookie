export interface Flashcard {
  id: string;
  front: string;
  back: string;
  /** Leitner box 0–4; higher = known better. */
  box: number;
  /** Epoch ms of last review */
  seen?: number;
}

/** Cards written inside notes as `term :: definition` (one per line). */
export function cardsFromNote(md: string): { front: string; back: string }[] {
  const out: { front: string; back: string }[] = [];
  for (const line of md.split(/\r?\n/)) {
    const m = /^\s*(?:[-*]\s+)?(.+?)\s+::\s+(.+)$/.exec(line);
    if (m) out.push({ front: m[1]!.trim(), back: m[2]!.trim() });
  }
  return out;
}

/** RFC 4180-ish CSV line parsing with quoted fields and doubled quotes. */
export function parseCsv(text: string, delimiter = ','): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"' && field === '') quoted = true;
    else if (c === delimiter) {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ''));
}

export interface ImportOptions {
  /** Separator between term and definition. 'auto' tries tab, then CSV, then " - ". */
  termSep?: 'auto' | 'tab' | 'comma' | string;
  /** Separator between cards. Quizlet's default is a newline; ";" is its other preset. */
  cardSep?: 'newline' | 'semicolon' | string;
}

/**
 * Imports pasted cards. Handles Quizlet's export (term⇥definition per line, or custom
 * separators), CSV with quoted fields, and simple "term - definition" lists.
 * A header row like "term,definition" is skipped.
 */
export function importCards(text: string, opts: ImportOptions = {}): { front: string; back: string }[] {
  const src = text.replace(/^﻿/, '').trim();
  if (!src) return [];
  const cardSep = opts.cardSep === 'semicolon' ? ';' : opts.cardSep && opts.cardSep !== 'newline' ? opts.cardSep : '\n';
  let termSep = opts.termSep ?? 'auto';
  if (termSep === 'auto') {
    if (src.includes('\t')) termSep = 'tab';
    else if (cardSep === '\n' && /^("[^"]*"|[^,\n]+),/m.test(src)) termSep = 'comma';
    else if (/ - /.test(src)) termSep = ' - ';
    else termSep = 'tab';
  }

  let pairs: string[][];
  if (termSep === 'comma' && cardSep === '\n') {
    pairs = parseCsv(src);
  } else {
    const sep = termSep === 'tab' ? '\t' : termSep === 'comma' ? ',' : termSep;
    pairs = src.split(cardSep).map((chunk) => {
      const idx = chunk.indexOf(sep);
      return idx < 0 ? [chunk] : [chunk.slice(0, idx), chunk.slice(idx + sep.length)];
    });
  }

  const out = pairs
    .filter((p) => p.length >= 2)
    .map((p) => ({ front: p[0]!.trim(), back: p.slice(1).join(', ').trim() }))
    .filter((c) => c.front && c.back);
  if (out[0] && /^(term|front|question|word)$/i.test(out[0].front) && /^(definition|back|answer|meaning)$/i.test(out[0].back)) out.shift();
  return out;
}

export function exportCardsTsv(cards: Pick<Flashcard, 'front' | 'back'>[]): string {
  return cards.map((c) => `${c.front.replace(/[\t\n]/g, ' ')}\t${c.back.replace(/[\t\n]/g, ' ')}`).join('\n');
}

/** Leitner scheduling: knew it → move up a box; missed → back to box 0. */
export function review(card: Flashcard, knew: boolean, now: number): Flashcard {
  return { ...card, box: knew ? Math.min(4, card.box + 1) : 0, seen: now };
}

/** Study order: lowest box first, least recently seen first, with a stable shuffle seed. */
export function studyQueue(cards: Flashcard[], seed = 1): Flashcard[] {
  const rand = (id: string) => {
    let h = seed;
    for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 2654435761);
    return (h >>> 0) / 4294967296;
  };
  return [...cards].sort((a, b) => a.box - b.box || (a.seen ?? 0) - (b.seen ?? 0) || rand(a.id) - rand(b.id));
}

/** Multiple-choice quiz: 3 distractors drawn from other cards' backs. */
export function quizChoices(card: Flashcard, deck: Flashcard[], seed = 1): string[] {
  const others = [...new Set(deck.filter((c) => c.id !== card.id && c.back !== card.back).map((c) => c.back))];
  const pick: string[] = [];
  let s = seed;
  while (pick.length < 3 && others.length) {
    s = (s * 9301 + 49297) % 233280;
    pick.push(others.splice(s % others.length, 1)[0]!);
  }
  const all = [...pick, card.back];
  // deterministic shuffle
  for (let i = all.length - 1; i > 0; i--) {
    s = (s * 9301 + 49297) % 233280;
    const j = s % (i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all;
}
