/**
 * Fuzzy scorer tuned for "< 3 keystrokes": word-initial matches score highest, so
 * "dm" → "Dark mode", "bio" → "BIO 201", "st" → "Start timer".
 * Returns null when not all query characters appear in order.
 */
export interface Match { score: number; indices: number[] }

export function fuzzyMatch(query: string, target: string): Match | null {
  const q = query.toLowerCase().replace(/\s+/g, '');
  if (!q) return { score: 0, indices: [] };
  const t = target.toLowerCase();
  // Exact substring at a word start: best possible.
  const sub = t.indexOf(query.toLowerCase().trim());
  const indices: number[] = [];
  let score = 0;
  let ti = 0;
  let prev = -2;
  for (const ch of q) {
    let found = -1;
    // Prefer the next word-start occurrence over the next plain occurrence.
    for (let j = ti; j < t.length; j++) {
      if (t[j] === ch && isWordStart(t, j)) {
        found = j;
        break;
      }
    }
    const plain = t.indexOf(ch, ti);
    if (found === -1 || (plain !== -1 && plain === prev + 1)) found = plain;
    if (found === -1) return null;
    score += isWordStart(t, found) ? 10 : 1;
    if (found === prev + 1) score += 5;
    indices.push(found);
    prev = found;
    ti = found + 1;
  }
  if (sub === 0) score += 30;
  else if (sub > 0 && isWordStart(t, sub)) score += 20;
  score -= Math.min(10, t.length / 10); // shorter labels win ties
  return { score, indices };
}

function isWordStart(t: string, i: number): boolean {
  if (i === 0) return true;
  const p = t[i - 1]!;
  const c = t[i]!;
  return /[\s\-_:/.()]/.test(p) || (/\d/.test(c) && !/\d/.test(p));
}

export function rank<T>(items: T[], query: string, text: (t: T) => string, limit = 50, boost?: (t: T) => number): { item: T; match: Match }[] {
  const out: { item: T; match: Match }[] = [];
  for (const item of items) {
    const m = fuzzyMatch(query, text(item));
    if (m) out.push({ item, match: boost ? { ...m, score: m.score + boost(item) } : m });
  }
  out.sort((a, b) => b.match.score - a.match.score);
  return out.slice(0, limit);
}
