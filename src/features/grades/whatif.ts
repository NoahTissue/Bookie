import type { CourseGrades, GradeCategory, GradeItem } from '../../core/types';

export interface CategoryResult {
  earned: number;
  possible: number;
  /** 0–100, null when nothing in the category is graded yet. */
  pct: number | null;
  /** Item ids dropped by the drop-lowest/highest rules. */
  dropped: string[];
}

function effective(item: GradeItem, useWhatIf: boolean): number | null {
  if (item.excluded) return null;
  if (useWhatIf && item.whatIf !== undefined && item.whatIf !== null) return item.whatIf;
  return item.score;
}

export function categoryResult(cat: GradeCategory, useWhatIf = true): CategoryResult {
  let graded = cat.items
    .map((it) => ({ it, s: effective(it, useWhatIf) }))
    .filter((x): x is { it: GradeItem; s: number } => x.s !== null && Number.isFinite(x.s));

  const dropped: string[] = [];
  const low = Math.max(0, Math.floor(cat.dropLowest ?? 0));
  const high = Math.max(0, Math.floor(cat.dropHighest ?? 0));
  if (low > 0 || high > 0) {
    // Drop by percentage, only among items with points possible, and never drop everything.
    const keep = new Set(cat.neverDrop);
    const droppable = graded
      .filter((x) => x.it.pointsPossible > 0 && !keep.has(x.it.id))
      .sort((a, b) => a.s / a.it.pointsPossible - b.s / b.it.pointsPossible);
    const nLow = Math.min(low, Math.max(0, droppable.length - 1));
    const nHigh = Math.min(high, Math.max(0, droppable.length - nLow - 1));
    const removed = new Set([...droppable.slice(0, nLow), ...droppable.slice(droppable.length - nHigh)].map((x) => x.it.id));
    graded = graded.filter((x) => !removed.has(x.it.id));
    dropped.push(...removed);
  }

  const earned = graded.reduce((a, x) => a + x.s, 0);
  const possible = graded.reduce((a, x) => a + Math.max(0, x.it.pointsPossible), 0);
  // A category with only extra credit (0 possible) contributes no percentage of its own.
  const pct = possible > 0 ? (earned / possible) * 100 : null;
  return { earned, possible, pct, dropped };
}

/** Course percent 0–100 (can exceed 100 with extra credit), or null if nothing is graded. */
export function coursePercent(g: CourseGrades, useWhatIf = true): number | null {
  if (g.weighted) {
    let weightSum = 0;
    let acc = 0;
    for (const cat of g.categories) {
      const r = categoryResult(cat, useWhatIf);
      if (r.pct === null || cat.weight <= 0) continue;
      weightSum += cat.weight;
      acc += cat.weight * r.pct;
    }
    // Canvas behaviour: weights of ungraded categories are redistributed proportionally, but
    // weights adding to more than 100% are extra credit and are not scaled back down.
    return weightSum > 0 ? acc / Math.min(weightSum, 100) : null;
  }
  let earned = 0;
  let possible = 0;
  for (const cat of g.categories) {
    const r = categoryResult(cat, useWhatIf);
    earned += r.earned;
    possible += r.possible;
  }
  return possible > 0 ? (earned / possible) * 100 : null;
}

function withItemScore(g: CourseGrades, itemId: string, score: number): CourseGrades {
  return {
    ...g,
    categories: g.categories.map((c) => ({
      ...c,
      items: c.items.map((it) => (it.id === itemId ? { ...it, whatIf: score, excluded: false } : it)),
    })),
  };
}

export interface NeededResult {
  /** Points needed on the item; 0 if the target is already locked in. */
  points: number;
  pointsPossible: number;
  /** Same as percent of the item's points. */
  pct: number;
  /** False when even 300% of the item's points wouldn't reach the target. */
  achievable: boolean;
}

/**
 * Minimum score on one item (usually the final) to reach `target` % in the course,
 * holding every other score (including what-ifs) fixed. Handles weights and drop rules
 * by bisection, since the course percent is monotonic in any single item's score.
 */
export function neededOnItem(g: CourseGrades, itemId: string, target: number): NeededResult | null {
  const item = g.categories.flatMap((c) => c.items).find((it) => it.id === itemId);
  if (!item || item.pointsPossible <= 0) return null;
  const pp = item.pointsPossible;
  const f = (s: number) => coursePercent(withItemScore(g, itemId, s)) ?? 0;
  if (f(0) >= target) return { points: 0, pointsPossible: pp, pct: 0, achievable: true };
  const hi = pp * 3;
  if (f(hi) < target) return { points: hi, pointsPossible: pp, pct: 300, achievable: false };
  let lo = 0;
  let up = hi;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + up) / 2;
    if (f(mid) >= target) up = mid;
    else lo = mid;
  }
  // Round up to 0.01 points so the reported score really reaches the target.
  const points = Math.ceil(up * 100 - 1e-6) / 100;
  return { points, pointsPossible: pp, pct: (points / pp) * 100, achievable: true };
}

/**
 * Quick calculator without assignment data: "my grade is `current`%, the final is worth
 * `finalWeight`%, I want `target`%". Returns the % needed on the final.
 */
export function neededOnFinal(current: number, finalWeight: number, target: number): number {
  const w = finalWeight / 100;
  if (w <= 0) return current >= target ? 0 : Infinity;
  return (target - current * (1 - w)) / w;
}

/** Ids of items with a what-if value that differs from the real score. */
export function changedItems(g: CourseGrades): string[] {
  return g.categories
    .flatMap((c) => c.items)
    .filter((it) => it.whatIf !== undefined && it.whatIf !== null && it.whatIf !== it.score)
    .map((it) => it.id);
}

/** Apply stored what-ifs (itemId → score) onto real grades. */
export function applyWhatIfs(g: CourseGrades, whatIfs: Record<string, number | null> | undefined): CourseGrades {
  if (!whatIfs) return g;
  return {
    ...g,
    categories: g.categories.map((c) => ({
      ...c,
      items: c.items.map((it) => (it.id in whatIfs ? { ...it, whatIf: whatIfs[it.id] } : it)),
    })),
  };
}
