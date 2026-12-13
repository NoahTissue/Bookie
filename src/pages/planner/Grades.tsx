import { useEffect, useRef, useState } from 'preact/hooks';
import { creditsItem, gradeHistoryItem, pastTermsItem, type Settings } from '../../core/storage';
import type { Course, CurrentCourseCredit, PastTerm } from '../../core/types';
import { clamp, courseLabel, round, uid } from '../../core/util';
import { courseStandings, cumulativeGpa, gpaNeededThisTerm, GRADE_POINTS, termGpa } from '../../features/grades/gpa';
import { sparklineSvg } from '../../features/grades/sparkline';
import { neededOnFinal } from '../../features/grades/whatif';
import { Empty, Field, Icon } from '../components';
import { useItem } from '../hooks';
import { courseFromHash } from '../whatif-link';
import { PageHeader } from '../Layout';

const LETTERS = Object.keys(GRADE_POINTS);

export function Grades({ courses, settings, sample }: { courses: Course[]; settings: Settings; sample?: boolean }) {
  const savedCredits = useItem(creditsItem);
  const savedPast = useItem(pastTermsItem);
  const savedHistory = useItem(gradeHistoryItem);
  const [sampleCredits, setSampleCredits] = useState<Record<string, CurrentCourseCredit>>({});
  const [samplePast, setSamplePast] = useState<PastTerm[]>([{ id: 'sample', name: 'Previous term', gpa: 3.48, credits: 15 }]);
  const credits = sample ? sampleCredits : savedCredits ?? {};
  const past = sample ? samplePast : savedPast ?? [];
  const history = sample ? {} : savedHistory ?? {};
  const [target, setTarget] = useState(3.5);

  const current = courseStandings(courses, credits);
  const wanted = courseFromHash(location.hash);
  const picked = courses.find((c) => c.key === wanted);
  const term = termGpa(current.map((c) => ({ credits: c.credits, points: c.points })));
  const cumulative = cumulativeGpa(past, current.map((c) => ({ credits: c.credits, points: c.points })));
  const need = gpaNeededThisTerm(past, term.credits, target);
  const trend = [...past.map((p) => p.gpa), ...(term.gpa !== null ? [term.gpa] : [])];

  const setCredit = (c: Course, patch: { credits?: number; letter?: string }) => {
    const next = { ...credits, [c.key]: { courseKey: c.key, name: c.name, credits: credits[c.key]?.credits ?? 3, ...credits[c.key], ...patch } };
    if (sample) setSampleCredits(next);
    else void creditsItem.setValue(next);
  };
  const setPast = (next: PastTerm[]) => sample ? setSamplePast(next) : void pastTermsItem.setValue(next);

  return (
    <>
      <PageHeader title="Grades & GPA" description={sample ? 'Try adjusting course credits, setting a GPA goal or estimating your final exam score.' : 'Current grades come from your LMS when you visit it. For assignment-level what-if, open the Bookie sidebar on a course page.'} />

      <section class="mb-6 grid gap-3 sm:grid-cols-3">
        <Big label="This term" value={term.gpa} sub={`${term.credits} credits`} />
        <Big label="Cumulative" value={cumulative.gpa} sub={`${cumulative.credits} credits`} spark={trend} />
        <div class="card gap-2 p-4">
          <span class="text-xs text-bk-muted">Goal</span>
          <div class="flex items-center gap-2">
            <input class="input w-20 tabular-nums" type="number" step="0.05" min="0" max="4.3" aria-label="Target cumulative GPA" value={target}
              onInput={(e) => setTarget(clamp(Number((e.target as HTMLInputElement).value) || 0, 0, 4.3))} />
            <span class="text-bk-muted">cumulative</span>
          </div>
          <span class="text-xs tabular-nums">
            {need === null ? 'Add course credits to see what this term needs.' : need > 4 ? `Needs ${round(need, 2)} this term, above a 4.0.` : need <= 0 ? 'Already secured.' : `Needs a ${round(need, 2).toFixed(2)} this term.`}
          </span>
        </div>
      </section>

      <h2 class="mb-2 text-base">Current courses</h2>
      {courses.length ? (
        <div class="card mb-6 overflow-x-auto p-0">
          <table class="table">
            <thead><tr><th>Course</th><th class="text-right">Grade</th><th>Trend</th><th>Letter</th><th>Credits</th></tr></thead>
            <tbody>
              {current.map(({ course: c, credits: cr, letter }) => (
                <tr key={c.key}>
                  <td class="max-w-[280px] truncate">{settings.courseStyle[c.key]?.nickname || c.name}</td>
                  <td class="text-right font-semibold tabular-nums">{c.scorePercent != null ? `${c.scorePercent.toFixed(2)}%` : '—'}</td>
                  <td><span dangerouslySetInnerHTML={{ __html: sparklineSvg((history[c.key] ?? []).map(([, p]) => p), { label: `${c.name} trend` }) }} /></td>
                  <td>
                    <select class="select h-7 w-28 text-xs" aria-label={`Letter for ${c.name}`} value={credits[c.key]?.letter ?? ''}
                      onChange={(e) => void setCredit(c, { letter: (e.target as HTMLSelectElement).value || undefined })}>
                      <option value="">{letter ? `${letter} (auto)` : 'Auto'}</option>
                      {LETTERS.map((l) => <option key={l} value={l}>{l}</option>)}
                    </select>
                  </td>
                  <td>
                    <input class="input h-7 w-16 text-xs tabular-nums" type="number" min="0" max="12" step="0.5" aria-label={`Credits for ${c.name}`} value={cr}
                      onChange={(e) => void setCredit(c, { credits: clamp(Number((e.target as HTMLInputElement).value) || 0, 0, 12) })} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div class="mb-6"><Empty icon="graduation-cap">Visit your LMS dashboard and Bookie will list your courses here.</Empty></div>
      )}

      <div class="grid gap-6 lg:grid-cols-2">
        <PastTerms past={past} onChange={setPast} />
        <FinalCalc key={picked?.key ?? ''} goal={settings.gradeGoal} course={picked} />
      </div>
    </>
  );
}

function Big({ label, value, sub, spark }: { label: string; value: number | null; sub: string; spark?: number[] }) {
  return (
    <div class="card gap-1 p-4">
      <span class="text-xs text-bk-muted">{label}</span>
      <div class="flex items-end gap-3">
        <span class="text-[28px] leading-none font-semibold tracking-[-0.3px] tabular-nums">{value === null ? '—' : value.toFixed(2)}</span>
        {spark && spark.length > 1 ? <span dangerouslySetInnerHTML={{ __html: sparklineSvg(spark, { width: 80, height: 24, label: 'GPA by term' }) }} /> : null}
      </div>
      <span class="text-xs text-bk-muted tabular-nums">{sub}</span>
    </div>
  );
}

function PastTerms({ past, onChange }: { past: PastTerm[]; onChange: (terms: PastTerm[]) => void }) {
  const [name, setName] = useState('');
  const [gpa, setGpa] = useState('');
  const [cr, setCr] = useState('');
  const add = () => {
    const g = Number(gpa);
    const c = Number(cr);
    if (!name.trim() || !(g >= 0 && g <= 4.3) || !(c > 0)) return;
    onChange([...past, { id: uid('t_'), name: name.trim().slice(0, 60), gpa: g, credits: c }]);
    setName(''); setGpa(''); setCr('');
  };
  return (
    <section class="card gap-3 p-4">
      <h2 class="text-base">Past terms</h2>
      {past.length ? (
        <ul class="flex flex-col">
          {past.map((t) => (
            <li key={t.id} class="flex items-center gap-3 border-t border-bk-border py-2 first:border-t-0">
              <span class="flex-1">{t.name}</span>
              <span class="font-semibold tabular-nums">{t.gpa.toFixed(2)}</span>
              <span class="w-20 text-right text-bk-muted tabular-nums">{t.credits} cr</span>
              <button type="button" class="btn" data-variant="ghost" data-size="icon-xs" aria-label={`Remove ${t.name}`} onClick={() => onChange(past.filter((x) => x.id !== t.id))}><Icon name="trash-2" size={14} /></button>
            </li>
          ))}
        </ul>
      ) : <p class="text-bk-muted">Add earlier terms to see your cumulative GPA and trend.</p>}
      <form class="grid grid-cols-[1fr_80px_80px_auto] gap-2" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input class="input" placeholder="Fall 2025" aria-label="Term name" value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} />
        <input class="input tabular-nums" placeholder="GPA" aria-label="Term GPA" type="number" step="0.01" min="0" max="4.3" value={gpa} onInput={(e) => setGpa((e.target as HTMLInputElement).value)} />
        <input class="input tabular-nums" placeholder="Credits" aria-label="Term credits" type="number" step="0.5" min="0" value={cr} onInput={(e) => setCr((e.target as HTMLInputElement).value)} />
        <button type="submit" class="btn" data-size="icon" aria-label="Add term"><Icon name="plus" /></button>
      </form>
    </section>
  );
}

function FinalCalc({ goal, course }: { goal: number; course?: Course }) {
  const [current, setCurrent] = useState(course?.scorePercent ?? 85);
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (course) ref.current?.scrollIntoView({ block: 'center' });
  }, []);
  const [weight, setWeight] = useState(25);
  const [target, setTarget] = useState(goal);
  const need = neededOnFinal(current, weight, target);
  return (
    <section ref={ref} class={`card gap-3 p-4 ${course ? 'outline-2 outline-bk-accent' : ''}`}>
      <h2 class="text-base">Score needed on the final{course ? `: ${courseLabel(course.name)}` : ''}</h2>
      <div class="grid grid-cols-3 gap-2">
        <Field label="Current grade %"><input class="input tabular-nums" type="number" step="0.1" value={current} onInput={(e) => setCurrent(Number((e.target as HTMLInputElement).value))} /></Field>
        <Field label="Final is worth %"><input class="input tabular-nums" type="number" step="1" min="0" max="100" value={weight} onInput={(e) => setWeight(Number((e.target as HTMLInputElement).value))} /></Field>
        <Field label="Target %"><input class="input tabular-nums" type="number" step="0.5" value={target} onInput={(e) => setTarget(Number((e.target as HTMLInputElement).value))} /></Field>
      </div>
      <div class="rounded-md bg-bk-surface-2 p-3 text-base font-semibold tabular-nums">
        {!Number.isFinite(need) ? 'Set how much the final is worth.' : need <= 0 ? `You’ll keep ${target}% even with a 0.` : need > 100 ? `You’d need ${round(need, 1)}%, which is more than a perfect score.` : `You need ${round(need, 1)}% on the final.`}
      </div>
    </section>
  );
}
