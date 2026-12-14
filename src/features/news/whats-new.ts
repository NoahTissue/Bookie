import { newItemsItem, type ClassItem } from '../../core/storage';

/** Something stays "new" until you open it, or for a week. */
export const NEW_FOR_MS = 7 * 86_400_000;
export type Seen = Record<string, number>;

/** Folds a fresh read of a class into what Bookie has seen. The first read is only a baseline:
 * nothing is new the first time Bookie looks at a class. Pure. */
export function trackNew(prev: Seen | undefined, items: ClassItem[], now: number): Seen {
  const next: Seen = {};
  for (const it of items) next[it.id] = prev ? (prev[it.id] ?? now) : 0;
  return next;
}

/** Ids still new at `now`. Pure. */
export function freshIds(seen: Seen | undefined, now: number): Set<string> {
  const out = new Set<string>();
  for (const [id, at] of Object.entries(seen ?? {})) if (at > 0 && now - at < NEW_FOR_MS) out.add(id);
  return out;
}

const DIRECT: Record<string, string[]> = { pages: ['page'], files: ['file'], assignments: ['assignment', 'quiz'], discussion_topics: ['discussion'], announcements: ['discussion'], quizzes: ['quiz'] };
const PATH = /^\/courses\/\d+\/(pages|files|assignments|discussion_topics|announcements|quizzes|modules\/items)\/([^/?#]+)/;
const clean = (path: string) => path.replace(/\/(download|preview)\/?$/, '').replace(/\/$/, '');

/** The class items a Canvas address points at: by its own kind and id, and by matching the
 * address of a module item. Pure. */
export function idsForPath(items: ClassItem[], href: string, origin: string): string[] {
  let u: URL;
  try {
    u = new URL(href, origin);
  } catch {
    return [];
  }
  if (u.origin !== origin) return [];
  const m = PATH.exec(u.pathname);
  if (!m) return [];
  const id = decodeURIComponent(m[2]!);
  const out = new Set((DIRECT[m[1]!] ?? []).map((k) => `${k}:${id}`));
  const path = clean(u.pathname);
  for (const it of items) {
    try {
      if (clean(new URL(it.url, origin).pathname) === path) out.add(it.id);
    } catch { /* a malformed address in the index never blocks the rest */ }
  }
  return [...out];
}

/** Opening something counts as seeing it. */
export async function markSeen(courseKey: string, ids: string[]): Promise<void> {
  if (!ids.length) return;
  const all = await newItemsItem.getValue();
  const seen = all[courseKey];
  if (!seen || !ids.some((id) => seen[id])) return;
  await newItemsItem.setValue({ ...all, [courseKey]: { ...seen, ...Object.fromEntries(ids.filter((id) => id in seen).map((id) => [id, 0])) } });
}

/** "Mark everything as seen", for one class or all of them. */
export async function markAllSeen(courseKey?: string): Promise<void> {
  const all = await newItemsItem.getValue();
  const zero = (s: Seen) => Object.fromEntries(Object.keys(s).map((id) => [id, 0]));
  await newItemsItem.setValue(Object.fromEntries(Object.entries(all).map(([k, s]) => [k, !courseKey || k === courseKey ? zero(s) : s])));
}
