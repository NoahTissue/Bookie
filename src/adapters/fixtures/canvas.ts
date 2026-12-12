// Realistic Canvas REST responses (trimmed to the fields Bookie reads, shapes per the
// Canvas LMS API docs). Used by unit tests and by `?bookie-demo` in the planner page.
import type { CanvasAssignmentGroup, CanvasCourse, CanvasPlannerItem, CanvasTodoItem } from '../canvas';

export const ORIGIN = 'https://school.instructure.com';

export const coursesJson: CanvasCourse[] = [
  {
    id: 101,
    name: 'BIO 201: Cell Biology',
    course_code: 'BIO 201',
    apply_assignment_group_weights: true,
    term: { name: 'Fall 2026' },
    enrollments: [
      { type: 'student', role: 'StudentEnrollment', enrollment_state: 'active', computed_current_score: 88.42, computed_current_grade: 'B+' },
    ],
  },
  {
    id: 102,
    name: 'MATH 221: Calculus II',
    course_code: 'MATH 221',
    apply_assignment_group_weights: false,
    term: { name: 'Fall 2026' },
    enrollments: [{ type: 'student', role: 'StudentEnrollment', enrollment_state: 'active', computed_current_score: 93.1, computed_current_grade: null }],
  },
  {
    id: 103,
    name: 'HIST 110: World History',
    course_code: 'HIST 110',
    term: { name: 'Fall 2026' },
    // Instructor hides totals from the course list: adapter falls back to /enrollments.
    enrollments: [{ type: 'student', role: 'StudentEnrollment', enrollment_state: 'active' }],
  },
  // Canvas returns stubs for courses that ended or haven't started.
  { id: 99, access_restricted_by_date: true },
];

export const enrollments103 = [{ type: 'StudentEnrollment', grades: { current_score: 76.5, current_grade: 'C' } }];

export const plannerJson: CanvasPlannerItem[] = [
  {
    course_id: 101,
    context_name: 'BIO 201: Cell Biology',
    plannable_id: 5001,
    plannable_type: 'assignment',
    plannable_date: '2026-12-14T06:59:00Z',
    plannable: { id: 5001, title: 'Lab report 4: Osmosis', due_at: '2026-12-14T06:59:00Z', points_possible: 20 },
    html_url: '/courses/101/assignments/5001',
    submissions: { submitted: false, excused: false, graded: false, missing: false },
    planner_override: null,
  },
  {
    course_id: 101,
    context_name: 'BIO 201: Cell Biology',
    plannable_id: 7001,
    plannable_type: 'quiz',
    plannable_date: '2026-12-12T17:00:00Z',
    plannable: { id: 7001, title: 'Quiz 9: Membranes', due_at: '2026-12-12T17:00:00Z', points_possible: 10 },
    html_url: '/courses/101/quizzes/7001',
    submissions: { submitted: true, graded: true },
    planner_override: null,
  },
  {
    course_id: 102,
    context_name: 'MATH 221: Calculus II',
    plannable_id: 8101,
    plannable_type: 'discussion_topic',
    plannable_date: '2026-12-15T05:00:00Z',
    plannable: { id: 8101, title: 'Week 14 discussion: Series convergence', due_at: '2026-12-15T05:00:00Z', points_possible: 5 },
    html_url: '/courses/102/discussion_topics/8101',
    submissions: { submitted: false },
    planner_override: { marked_complete: true },
  },
  {
    course_id: 102,
    plannable_id: 9001,
    plannable_type: 'announcement',
    plannable_date: '2026-12-10T15:00:00Z',
    plannable: { id: 9001, title: 'Office hours moved' },
    html_url: '/courses/102/discussion_topics/9001',
    submissions: false,
  },
  {
    plannable_id: 31,
    plannable_type: 'planner_note',
    plannable_date: '2026-12-13T12:00:00Z',
    plannable: { id: 31, title: 'Buy lab goggles', todo_date: '2026-12-13T12:00:00Z' },
    submissions: false,
  },
];

export const todoJson: CanvasTodoItem[] = [
  {
    type: 'submitting',
    course_id: 102,
    context_name: 'MATH 221: Calculus II',
    html_url: `${ORIGIN}/courses/102/assignments/5002#submit`,
    assignment: { id: 5002, name: 'Problem set 7', due_at: '2026-12-16T06:59:00Z', points_possible: 50, html_url: `${ORIGIN}/courses/102/assignments/5002`, course_id: 102 },
  },
  {
    // Duplicate of a planner item: must merge, not double-count.
    type: 'submitting',
    course_id: 101,
    html_url: `${ORIGIN}/courses/101/assignments/5001#submit`,
    assignment: { id: 5001, name: 'Lab report 4: Osmosis', due_at: '2026-12-14T06:59:00Z', points_possible: 20, html_url: `${ORIGIN}/courses/101/assignments/5001`, course_id: 101 },
  },
  { type: 'grading', course_id: 101, assignment: { id: 1, name: 'Teacher-only item' } },
];

export const assignmentGroups101: CanvasAssignmentGroup[] = [
  {
    id: 1,
    name: 'Labs',
    group_weight: 30,
    rules: { drop_lowest: 1 },
    assignments: [
      { id: 11, name: 'Lab 1', points_possible: 20, submission: { score: 18, workflow_state: 'graded' } },
      { id: 12, name: 'Lab 2', points_possible: 20, submission: { score: 10, workflow_state: 'graded' } },
      { id: 13, name: 'Lab 3', points_possible: 20, submission: { score: 19, workflow_state: 'graded' } },
      { id: 5001, name: 'Lab report 4: Osmosis', points_possible: 20, submission: { score: null, workflow_state: 'unsubmitted' } },
    ],
  },
  {
    id: 2,
    name: 'Quizzes',
    group_weight: 20,
    assignments: [
      { id: 21, name: 'Quiz 8', points_possible: 10, submission: { score: 9, workflow_state: 'graded' } },
      { id: 7001, name: 'Quiz 9: Membranes', points_possible: 10, submission: { score: 8, workflow_state: 'graded' } },
      { id: 22, name: 'Practice quiz', points_possible: 10, omit_from_final_grade: true, submission: { score: 2, workflow_state: 'graded' } },
      { id: 23, name: 'Quiz 7', points_possible: 10, submission: { score: null, excused: true, workflow_state: 'graded' } },
    ],
  },
  {
    id: 3,
    name: 'Midterm',
    group_weight: 20,
    assignments: [{ id: 31, name: 'Midterm exam', points_possible: 100, submission: { score: 84, workflow_state: 'graded' } }],
  },
  {
    id: 4,
    name: 'Final exam',
    group_weight: 30,
    assignments: [{ id: 41, name: 'Final exam', points_possible: 100, submission: null }],
  },
];

/** Minimal Canvas dashboard markup for DOM fallback / card badge tests. */
export const dashboardHtml = `
<div id="application" class="ic-app">
  <div id="DashboardCard_Container">
    <div class="ic-DashboardCard">
      <div class="ic-DashboardCard__header">
        <span class="screenreader-only">BIO 201: Cell Biology</span>
        <div class="ic-DashboardCard__header_hero" style="background-color:#127A1B"></div>
        <a class="ic-DashboardCard__link" href="/courses/101">
          <div class="ic-DashboardCard__header_content">
            <h3 class="ic-DashboardCard__header-title"><span>BIO 201: Cell Biology</span></h3>
          </div>
        </a>
      </div>
    </div>
    <div class="ic-DashboardCard">
      <div class="ic-DashboardCard__header">
        <div class="ic-DashboardCard__header_hero"></div>
        <a class="ic-DashboardCard__link" href="/courses/102"><h3 class="ic-DashboardCard__header-title"><span>MATH 221: Calculus II</span></h3></a>
      </div>
    </div>
  </div>
  <aside id="right-side">
    <ul class="to-do-list">
      <li><a href="/courses/102/assignments/5002">Problem set 7</a><span class="todo-details__context">MATH 221</span><span>Dec 15 at 11:59pm</span></li>
    </ul>
  </aside>
</div>`;
