import { describe, expect, it } from 'vitest';
import { mapAssignmentGroups } from '../src/adapters/canvas';
import { assignmentGroups101, ORIGIN } from '../src/adapters/fixtures/canvas';
import type { CourseGrades } from '../src/core/types';
import { cumulativeGpa, gpaNeededThisTerm, letterFor, pointsFor, termGpa } from '../src/features/grades/gpa';
import { sparklinePath, sparklineSvg } from '../src/features/grades/sparkline';
import { applyWhatIfs, categoryResult, changedItems, coursePercent, neededOnFinal, neededOnItem } from '../src/features/grades/whatif';

const bio = () => mapAssignmentGroups(assignmentGroups101, `${ORIGIN}|101`, true);

describe('category math', () => {
  it('drops the lowest score by percentage', () => {
    const r = categoryResult(bio().categories[0]!);
    expect(r.dropped).toEqual(['12']);
    expect(r.pct).toBeCloseTo(92.5);
  });

  it('never drops the only graded item', () => {
    const r = categoryResult({ id: 'c', name: 'c', weight: 10, dropLowest: 2, items: [{ id: 'a', name: 'a', pointsPossible: 10, score: 3 }] });
    expect(r.dropped).toEqual([]);
    expect(r.pct).toBe(30);
  });

  it('excludes excused items and ignores ungraded ones', () => {
    const r = categoryResult(bio().categories[1]!);
    expect(r.earned).toBe(17);
    expect(r.possible).toBe(20);
  });

  it('counts extra credit (0 points possible) toward earned points', () => {
    const r = categoryResult({ id: 'c', name: 'c', weight: 0, items: [
      { id: 'a', name: 'a', pointsPossible: 10, score: 8 },
      { id: 'b', name: 'Bonus', pointsPossible: 0, score: 2 },
    ] });
    expect(r.pct).toBe(100);
  });
});

describe('course percent', () => {
  it('redistributes the weight of ungraded categories', () => {
    expect(coursePercent(bio())).toBeCloseTo(87.9286, 3);
  });

  it('uses total points when unweighted', () => {
    expect(coursePercent({ ...bio(), weighted: false })).toBeCloseTo((37 + 17 + 84) / (40 + 20 + 100) * 100, 6);
  });

  it('returns null when nothing is graded', () => {
    const g: CourseGrades = { courseKey: 'k', weighted: true, categories: [{ id: 'x', name: 'x', weight: 100, items: [{ id: 'i', name: 'i', pointsPossible: 10, score: null }] }] };
    expect(coursePercent(g)).toBeNull();
  });
});

describe('what-if', () => {
  it('applies hypothetical scores, including to ungraded work', () => {
    const g = applyWhatIfs(bio(), { '5001': 20 });
    expect(coursePercent(g)).toBeCloseTo(6230 / 70, 6);
    expect(coursePercent(g, false)).toBeCloseTo(6155 / 70, 6); // real grade unchanged
    expect(changedItems(g)).toEqual(['5001']);
  });

  it('a what-if on the final brings its category into the grade', () => {
    const g = applyWhatIfs(bio(), { '41': 70 });
    expect(coursePercent(g)).toBeCloseTo((6155 + 30 * 70) / 100, 6);
  });

  it('finds the score needed on the final for a goal', () => {
    const r = neededOnItem(bio(), '41', 90)!;
    expect(r.achievable).toBe(true);
    expect(r.points).toBe(94.84);
    // The reported score really reaches the goal…
    expect(coursePercent(applyWhatIfs(bio(), { '41': r.points }))).toBeGreaterThanOrEqual(90);
    // …and 0.01 less does not.
    expect(coursePercent(applyWhatIfs(bio(), { '41': r.points - 0.01 }))).toBeLessThan(90);
  });

  it('reports unreachable and already-secured goals', () => {
    expect(neededOnItem(bio(), '41', 160)!.achievable).toBe(false); // even 300 pts tops out at 151.55%
    expect(neededOnItem(bio(), '41', 20)!.points).toBe(0);
    expect(neededOnItem(bio(), 'nope', 90)).toBeNull();
  });

  it('solves around drop-lowest rules', () => {
    // Lab report 4 replaces the dropped Lab 2 only once it beats 50%.
    const r = neededOnItem(bio(), '5001', 89)!;
    expect(coursePercent(applyWhatIfs(bio(), { '5001': r.points }))).toBeGreaterThanOrEqual(89);
  });

  it('quick final calculator', () => {
    expect(neededOnFinal(85, 20, 90)).toBeCloseTo(110);
    expect(neededOnFinal(92, 25, 90)).toBeCloseTo(84);
  });
});

describe('letters and GPA', () => {
  it('maps percents to letters at the boundaries', () => {
    expect(letterFor(93)).toBe('A');
    expect(letterFor(92.99)).toBe('A-');
    expect(letterFor(59.9)).toBe('F');
    expect(letterFor(null)).toBeNull();
    expect(pointsFor('b+')).toBe(3.3);
    expect(pointsFor('Z')).toBeNull();
  });

  it('weights term GPA by credits and skips blanks', () => {
    const r = termGpa([{ credits: 4, points: 4 }, { credits: 3, points: 3 }, { credits: 2, points: null }, { credits: 0, points: 0 }]);
    expect(r.gpa).toBeCloseTo(25 / 7);
    expect(r.credits).toBe(7);
  });

  it('combines past terms with the current term', () => {
    const past = [{ id: '1', name: 'Fall 25', gpa: 3.5, credits: 15 }, { id: '2', name: 'Spring 26', gpa: 3.8, credits: 15 }];
    const r = cumulativeGpa(past, [{ credits: 16, points: 4 }]);
    expect(r.credits).toBe(46);
    expect(r.gpa).toBeCloseTo((52.5 + 57 + 64) / 46);
    expect(gpaNeededThisTerm(past, 15, 3.7)).toBeCloseTo((3.7 * 45 - 109.5) / 15);
  });
});

describe('sparkline', () => {
  it('draws a path scaled into the box', () => {
    expect(sparklinePath([1, 2, 3], 10, 10, 0)).toBe('M0.0 10.0 L5.0 5.0 L10.0 0.0');
    expect(sparklineSvg([80, 85])).toContain('bk-spark-up');
    expect(sparklineSvg([80])).toBe('');
  });
});
