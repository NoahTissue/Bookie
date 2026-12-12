import type { Course, CurrentCourseCredit, PastTerm } from '../../core/types';

/** Minimum percent for each letter (common US 4.0 scale). */
export const LETTER_SCALE: [string, number][] = [
  ['A+', 97], ['A', 93], ['A-', 90], ['B+', 87], ['B', 83], ['B-', 80],
  ['C+', 77], ['C', 73], ['C-', 70], ['D+', 67], ['D', 63], ['D-', 60], ['F', 0],
];

export const GRADE_POINTS: Record<string, number> = {
  'A+': 4.0, A: 4.0, 'A-': 3.7, 'B+': 3.3, B: 3.0, 'B-': 2.7,
  'C+': 2.3, C: 2.0, 'C-': 1.7, 'D+': 1.3, D: 1.0, 'D-': 0.7, F: 0,
};

export function letterFor(pct: number | null | undefined, scale = LETTER_SCALE): string | null {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return null;
  for (const [letter, min] of scale) if (pct >= min) return letter;
  return 'F';
}

export function pointsFor(letter: string | null | undefined): number | null {
  if (!letter) return null;
  const v = GRADE_POINTS[letter.trim().toUpperCase().replace('−', '-')];
  return v === undefined ? null : v;
}

export interface CreditedGrade { credits: number; points: number | null }

/** Credit-weighted GPA; courses without points or credits are ignored. */
export function termGpa(courses: CreditedGrade[]): { gpa: number | null; credits: number } {
  let qp = 0;
  let credits = 0;
  for (const c of courses) {
    if (c.points === null || !(c.credits > 0)) continue;
    qp += c.points * c.credits;
    credits += c.credits;
  }
  return { gpa: credits > 0 ? qp / credits : null, credits };
}

/** Each course with the credits and letter the GPA math uses (3 credits unless set). */
export function courseStandings(courses: Course[], credits: Record<string, CurrentCourseCredit>) {
  return courses.map((course) => {
    const c = credits[course.key];
    const letter = c?.letter || course.letter || letterFor(course.scorePercent);
    const graded = course.scorePercent != null || !!letter;
    return { course, credits: c?.credits ?? 3, letter, points: pointsFor(letter), graded };
  });
}

export function averagePercent(courses: Course[]): number | null {
  const scores = courses.flatMap((c) => (c.scorePercent != null ? [c.scorePercent] : []));
  return scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null;
}

/** Cumulative GPA across past terms (stored as GPA + credits) and the current term. */
export function cumulativeGpa(past: PastTerm[], current: CreditedGrade[]): { gpa: number | null; credits: number } {
  const cur = termGpa(current);
  let qp = cur.gpa !== null ? cur.gpa * cur.credits : 0;
  let credits = cur.gpa !== null ? cur.credits : 0;
  for (const t of past) {
    if (!(t.credits > 0) || !Number.isFinite(t.gpa)) continue;
    qp += t.gpa * t.credits;
    credits += t.credits;
  }
  return { gpa: credits > 0 ? qp / credits : null, credits };
}

/** GPA needed this term to reach a cumulative target. */
export function gpaNeededThisTerm(past: PastTerm[], termCredits: number, target: number): number | null {
  const prior = cumulativeGpa(past, []);
  if (!(termCredits > 0)) return null;
  const priorQp = (prior.gpa ?? 0) * prior.credits;
  return (target * (prior.credits + termCredits) - priorQp) / termCredits;
}
