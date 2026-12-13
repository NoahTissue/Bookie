import { creditsItem, gradeHistoryItem, getSettings, patchSettings, whatIfItem } from '../../core/storage';
import type { Course, CourseGrades, CurrentCourseCredit } from '../../core/types';
import { round } from '../../core/util';
import { averagePercent, courseStandings, letterFor, termGpa } from '../../features/grades/gpa';
import { sparklineSvg } from '../../features/grades/sparkline';
import { applyWhatIfs, categoryResult, changedItems, coursePercent, neededOnItem } from '../../features/grades/whatif';
import { courseSlot, slotStyle } from '../../features/themes/course-colors';
import type { UiCtx } from '../context';
import { courseTag, h, icon, iconButton } from '../h';

const state: {
  courseId: string | null;
  grades: Map<string, CourseGrades | 'loading' | 'error'>;
  whatIfs: Record<string, Record<string, number | null>>;
  history: Record<string, [number, number][]>;
  goal: number | null;
  goalItem: string | null;
  credits: Record<string, CurrentCourseCredit>;
  showUngraded: boolean;
} = { courseId: null, grades: new Map(), whatIfs: {}, history: {}, goal: null, goalItem: null, credits: {}, showUngraded: false };

let loaded = false;
async function ensureLoaded(ctx: UiCtx) {
  if (loaded) return;
  loaded = true;
  [state.whatIfs, state.history, state.credits] = await Promise.all([whatIfItem.getValue(), gradeHistoryItem.getValue(), creditsItem.getValue()]);
  state.goal = (await getSettings()).gradeGoal;
  ctx.rerender();
}

const fmtPct = (n: number | null | undefined) => (n === null || n === undefined ? '—' : `${round(n, 2).toFixed(2)}%`);

export function renderGrades(ctx: UiCtx): HTMLElement {
  void ensureLoaded(ctx);
  if (!ctx.adapter.capabilities.grades) {
    return h('div', { class: 'empty' }, icon('graduation-cap', 20),
      h('p', null, `${ctx.adapter.label} doesn’t share grades with extensions. You can still track GPA in the Bookie planner.`),
      h('div', { style: 'margin-top:12px' }, h('button', { class: 'btn btn-outline btn-sm', onclick: () => ctx.openPage('planner', 'grades') }, 'Open GPA calculator')));
  }
  const course = state.courseId ? ctx.courses.find((c) => c.id === state.courseId) : undefined;
  return course ? renderWhatIf(ctx, course) : renderCourseList(ctx);
}

function renderCourseList(ctx: UiCtx): HTMLElement {
  if (!ctx.courses.length) {
    return h('div', { class: 'empty' }, icon('graduation-cap', 20),
      h('p', null, 'Open your dashboard so Bookie can read your courses.'));
  }
  const standings = courseStandings(ctx.courses, state.credits);
  const graded = standings.filter((s) => s.graded);
  const ungraded = standings.filter((s) => !s.graded);
  const gpa = termGpa(graded).gpa;
  const average = averagePercent(graded.map((s) => s.course));
  const stat = (label: string, value: string) => h('div', null, h('div', { class: 'small muted' }, label), h('div', { class: 'big' }, value));
  const summary = h('div', { class: 'card row', style: 'justify-content:space-between;align-items:flex-end' },
    stat('Estimated GPA', gpa === null ? '—' : gpa.toFixed(2)),
    stat('Average', average === null ? '—' : `${average.toFixed(1)}%`),
    h('div', { class: 'small', style: 'text-align:right' }, `${graded.length} graded`, h('br'), h('a', { href: '#', onclick: (e: Event) => { e.preventDefault(); ctx.openPage('planner', 'grades'); } }, 'Set credits')));

  return h(
    'div',
    { class: 'stack' },
    summary,
    graded.length ? h('div', { class: 'task-list' }, graded.map((s) => courseRow(ctx, s.course))) : null,
    ungraded.length
      ? h('details', { class: 'ungraded', open: state.showUngraded, ontoggle: (e: Event) => { state.showUngraded = (e.target as HTMLDetailsElement).open; } },
          h('summary', null, `Ungraded courses (${ungraded.length})`),
          h('div', { class: 'task-list' }, ungraded.map((s) => courseRow(ctx, s.course))))
      : null,
    h('p', { class: 'small muted', style: 'margin:0' }, 'Grades come from your LMS and stay on this device. Pick a course to try what-if scores.'),
  );
}

function courseRow(ctx: UiCtx, c: Course): HTMLElement {
  const series = (state.history[c.key] ?? []).map(([, p]) => p);
  return h(
    'button',
    {
      class: 'course-row',
      type: 'button',
      onclick: () => {
        state.courseId = c.id;
        ctx.rerender();
      },
      'aria-label': `What-if for ${c.name}`,
    },
    courseTag(courseStyle(ctx, c), displayName(ctx, c), c.name),
    h('span', { html: sparklineSvg(series, { label: `${c.name} grade trend` }) }),
    h('span', { class: 'grade' }, fmtPct(c.scorePercent),
      h('div', { class: 'small muted' }, c.letter ?? letterFor(c.scorePercent) ?? '')),
  );
}

function courseStyle(ctx: UiCtx, c: Course, mode = ctx.engine.current.mode): string {
  return slotStyle(courseSlot(c.key, ctx.engine.currentSettings.courseStyle[c.key]?.color), mode);
}

function displayName(ctx: UiCtx, c: Course): string {
  return ctx.engine.currentSettings.courseStyle[c.key]?.nickname || c.name;
}

function renderWhatIf(ctx: UiCtx, course: Course): HTMLElement {
  const key = course.key;
  let g = state.grades.get(key);
  if (!g) {
    state.grades.set(key, 'loading');
    void ctx.adapter
      .loadGrades?.({ origin: ctx.origin, root: document, now: ctx.now(), signal: ctx.signal }, course.id)
      .catch(() => null)
      .then((res) => {
        if (ctx.signal.aborted) return void state.grades.delete(key);
        state.grades.set(key, res ?? 'error');
        ctx.rerender();
      });
    g = 'loading';
  }

  const back = h('button', { class: 'btn btn-ghost btn-sm', onclick: () => {
    if (state.grades.get(key) === 'error') state.grades.delete(key); // retry next time
    state.courseId = null;
    ctx.rerender();
  } }, icon('chevron-left'), 'All courses');
  const head = h('div', { class: 'row' }, back);
  if (g === 'loading') return h('div', { class: 'stack' }, head, h('p', { class: 'muted' }, 'Loading assignments…'));
  if (g === 'error') return h('div', { class: 'stack' }, head, h('p', { class: 'muted' }, 'Couldn’t read assignments for this course. The instructor may hide grades.'));

  const wi = state.whatIfs[key] ?? {};
  const grades = applyWhatIfs(g, wi);
  const real = coursePercent(grades, false);
  const sim = coursePercent(grades, true);
  const changed = changedItems(grades);

  const allItems = grades.categories.flatMap((c) => c.items.filter((i) => i.pointsPossible > 0));
  const ungraded = allItems.filter((i) => i.score === null);
  // The remembered assignment may belong to another course.
  if (!allItems.some((i) => i.id === state.goalItem))
    state.goalItem = (ungraded.find((i) => /final/i.test(i.name)) ?? ungraded[ungraded.length - 1] ?? allItems[allItems.length - 1])?.id ?? null;
  const goal = state.goal ?? 90;
  const needed = state.goalItem ? neededOnItem(grades, state.goalItem, goal) : null;

  const save = async (itemId: string, value: number | null) => {
    const next = { ...wi };
    if (value === null) delete next[itemId];
    else next[itemId] = value;
    state.whatIfs = { ...state.whatIfs, [key]: next };
    await whatIfItem.setValue(state.whatIfs);
    ctx.rerender();
  };

  const summary = h(
    'div',
    { class: 'card row', style: 'justify-content:space-between' },
    h('div', null, h('div', { class: 'small muted' }, 'Actual'), h('div', { class: 'big' }, fmtPct(real)), h('div', { class: 'small muted' }, letterFor(real) ?? '')),
    h('div', { style: 'text-align:right' }, h('div', { class: 'small muted' }, changed.length ? `What-if (${changed.length} changed)` : 'What-if'),
      h('div', { class: 'big', style: changed.length ? 'color:var(--bk-accent)' : undefined }, fmtPct(sim)),
      h('div', { class: 'small muted' }, letterFor(sim) ?? '')),
  );

  const goalInput = h('input', { class: 'input input-sm bk-num', type: 'number', min: 0, max: 150, step: 0.5, value: String(goal), 'aria-label': 'Target course percent', style: 'width:72px',
    onchange: async () => {
      state.goal = Number(goalInput.value) || 0;
      await patchSettings({ gradeGoal: state.goal });
      ctx.rerender();
    },
    onkeydown: (e: KeyboardEvent) => e.stopPropagation() });
  const itemSelect = h('select', { class: 'select input-sm', 'aria-label': 'Assignment to solve for',
    onchange: () => { state.goalItem = itemSelect.value; ctx.rerender(); } },
    allItems.map((i) => h('option', { value: i.id, selected: i.id === state.goalItem }, i.name)));

  const goalCard = h(
    'div',
    { class: 'card stack', style: 'gap:8px' },
    h('div', { class: 'row' }, icon('target'), h('strong', null, 'Grade goal'), h('span', { class: 'grow' }), goalInput, h('span', { class: 'small' }, '%')),
    itemSelect,
    needed
      ? h('div', { class: 'bk-num' },
          !needed.achievable ? `Even ${round(needed.pointsPossible * 3)} pts wouldn’t reach ${goal}%.`
            : needed.points === 0 ? `You’ll hit ${goal}% even with 0 on this.`
              : `You need ${needed.points} / ${needed.pointsPossible} (${round(needed.pct, 1)}%) to reach ${goal}%.`)
      : h('div', { class: 'small muted' }, 'Pick an assignment with points to solve for.'),
  );

  const cats = grades.categories.map((cat) => {
    const r = categoryResult(cat);
    return h(
      'div',
      { class: 'cat' },
      h('div', { class: 'cat-head' }, h('span', null, cat.name),
        h('span', { class: 'bk-num muted' }, `${grades.weighted ? `${cat.weight}% · ` : ''}${fmtPct(r.pct)}`)),
      cat.items.map((it) => {
        const input = h('input', {
          class: 'input input-sm',
          type: 'number',
          step: 0.5,
          min: 0,
          placeholder: it.score === null ? '—' : String(it.score),
          value: it.whatIf !== undefined && it.whatIf !== null ? String(it.whatIf) : it.score !== null ? String(it.score) : '',
          'aria-label': `Score for ${it.name} out of ${it.pointsPossible}`,
          onkeydown: (e: KeyboardEvent) => e.stopPropagation(),
          onchange: () => {
            const v = input.value.trim();
            const n = v === '' ? null : Number(v);
            void save(it.id, n === null || Number.isNaN(n) || n === it.score ? null : n);
          },
        });
        return h('div', { class: 'item', 'data-changed': String(changed.includes(it.id)), 'data-dropped': String(r.dropped.includes(it.id)) },
          h('span', { class: 'item-name ellipsis', title: it.excluded ? `${it.name} (excused)` : it.name }, it.name, it.excluded ? ' (excused)' : ''),
          input,
          h('span', { class: 'bk-num muted small' }, `/ ${it.pointsPossible}`));
      }),
    );
  });

  return h(
    'div',
    { class: 'stack' },
    h('div', { class: 'row' }, back, h('span', { class: 'grow' }),
      changed.length ? h('button', { class: 'btn btn-ghost btn-sm', onclick: async () => {
        state.whatIfs = { ...state.whatIfs, [key]: {} };
        await whatIfItem.setValue(state.whatIfs);
        ctx.rerender();
      } }, icon('rotate-ccw', 14), 'Reset') : null),
    h('div', { class: 'course-head', style: courseStyle(ctx, course) }, h('span', { class: 'bk-dot' }), h('h2', { class: 'ellipsis' }, displayName(ctx, course))),
    summary,
    goalCard,
    ...cats,
    iconButton('external-link', 'Open grades in LMS', () => location.assign(`${course.url}/grades`), 'btn btn-outline btn-sm'),
  );
}
