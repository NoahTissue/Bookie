import { browser } from 'wxt/browser';
import type { Deck, Note } from './idb';

/**
 * Content script → background protocol. The background validates every message:
 * content scripts run next to untrusted pages, so shapes are checked, sizes capped,
 * and only these types are accepted.
 */
export type Msg =
  | { type: 'notes:list'; courseKey?: string }
  | { type: 'notes:put'; note: Note }
  | { type: 'notes:delete'; id: string }
  | { type: 'decks:list'; courseKey?: string }
  | { type: 'decks:put'; deck: Deck }
  | { type: 'open:page'; page: 'planner' | 'options'; hash?: string };

const MAX_TEXT = 200_000;
const isStr = (v: unknown, max = 500): v is string => typeof v === 'string' && v.length <= max;

export function validateNote(n: unknown): n is Note {
  const x = n as Note;
  return (
    !!x && isStr(x.id, 80) && isStr(x.courseKey, 600) && isStr(x.title, 300) && isStr(x.body, MAX_TEXT) &&
    Number.isFinite(x.updatedAt) && (x.courseName === undefined || isStr(x.courseName, 300))
  );
}

export function validateDeck(d: unknown): d is Deck {
  const x = d as Deck;
  return (
    !!x && isStr(x.id, 80) && isStr(x.courseKey, 600) && isStr(x.name, 300) && Number.isFinite(x.updatedAt) &&
    Array.isArray(x.cards) && x.cards.length <= 5000 &&
    x.cards.every((c) => !!c && isStr(c.id, 80) && isStr(c.front, 5000) && isStr(c.back, 5000) && Number.isInteger(c.box) &&
      (c.seen === undefined || Number.isFinite(c.seen)))
  );
}

// Only the validated fields are stored, so nothing oversized rides along.
export const cleanNote = ({ id, courseKey, courseName, title, body, updatedAt }: Note): Note =>
  ({ id, courseKey, courseName, title, body, updatedAt });
export const cleanDeck = ({ id, courseKey, name, updatedAt, cards }: Deck): Deck =>
  ({ id, courseKey, name, updatedAt, cards: cards.map(({ id, front, back, box, seen }) => ({ id, front, back, box, seen })) });

export function validateMsg(m: unknown): m is Msg {
  if (!m || typeof m !== 'object') return false;
  const x = m as Record<string, unknown>;
  switch (x.type) {
    case 'notes:list':
    case 'decks:list':
      return x.courseKey === undefined || isStr(x.courseKey, 600);
    case 'notes:put':
      return validateNote(x.note);
    case 'decks:put':
      return validateDeck(x.deck);
    case 'notes:delete':
      return isStr(x.id, 80);
    case 'open:page':
      return (x.page === 'planner' || x.page === 'options') && (x.hash === undefined || (isStr(x.hash, 100) && /^[\w/-]*$/.test(x.hash)));
    default:
      return false;
  }
}

export async function send<T = unknown>(msg: Msg): Promise<T> {
  const res = (await browser.runtime.sendMessage(msg)) as { ok: boolean; data?: T; error?: string } | undefined;
  if (!res?.ok) throw new Error(res?.error ?? 'Bookie’s background worker didn’t answer. Reload the page.');
  return res.data as T;
}
