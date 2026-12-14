// A believable Canvas LMS for store screenshots and visual checks. Markup uses Canvas's own
// class names (ic-app-header, ic-DashboardCard, context_module, #grades_summary…), so Bookie
// themes it exactly the way it themes a real school's Canvas. All data is fictional.

export const STUDENT = { name: 'Alex Rivera', initials: 'AR' };
export const SCHOOL = 'Northfield University';

export const COURSES = [
  { id: 101, code: 'BIO 201', name: 'BIO 201: Cell Biology', color: '#127A1B', score: 86.25, letter: 'B' },
  { id: 102, code: 'MATH 221', name: 'MATH 221: Calculus II', color: '#0B9BE3', score: 93.1, letter: 'A' },
  { id: 103, code: 'HIST 110', name: 'HIST 110: World History', color: '#BF32A4', score: 76.5, letter: 'C' },
  { id: 104, code: 'PSYC 101', name: 'PSYC 101: Intro to Psychology', color: '#D97900', score: 91.2, letter: 'A-' },
  { id: 105, code: 'ENGL 102', name: 'ENGL 102: Writing & Rhetoric', color: '#4554A4', score: 85.7, letter: 'B' },
  { id: 106, code: 'CHEM 115', name: 'CHEM 115: General Chemistry', color: '#E71F63', score: 89.9, letter: 'B+' },
];

export const coursesApi = COURSES.map((c) => ({
  id: c.id, name: c.name, course_code: c.code, term: { name: 'Fall 2026' }, apply_assignment_group_weights: c.id === 101,
  enrollments: [{ type: 'student', role: 'StudentEnrollment', enrollment_state: 'active', computed_current_score: c.score, computed_current_grade: c.letter }],
}));

const P = 'https://school.instructure.com';
/** BIO 201's modules. Items link the Canvas way: /courses/:id/modules/items/:itemId. */
export const MODULES = [
  { id: 11, name: 'Week 6: Membranes & transport', items: [
    ['Page', 'Reading guide: Membrane structure', 'membrane-reading-guide'], ['File', 'Lecture 11 slides: Transport.pdf', 711],
    ['Assignment', 'Lab report 3: Diffusion', 4003], ['Quiz', 'Quiz 8: Transport', 7008]] },
  { id: 12, name: 'Week 7: Cell signaling', items: [
    ['Page', 'Overview: How cells talk', 'how-cells-talk'], ['File', 'Lecture 13 slides: Signal transduction.pdf', 713],
    ['File', 'Lecture 14 slides: Second messengers.pdf', 714], ['Discussion', 'Discussion: Hormones in the news', 8001],
    ['Assignment', 'Lab report 4: Osmosis', 5001], ['Quiz', 'Quiz 9: Membranes', 7001]] },
  { id: 13, name: 'Week 8: Cell cycle & mitosis', items: [
    ['Page', 'Study guide: Mitosis checkpoints', 'mitosis-study-guide'], ['File', 'Lecture 15 slides: The cell cycle.pdf', 715],
    ['Assignment', 'Problem set: Cell cycle timing', 5003], ['ExternalUrl', 'Interactive: Mitosis animation', 0]] },
  { id: 14, name: 'Final exam review', items: [
    ['Page', 'Final exam study guide', 'final-study-guide'], ['File', 'Practice final (with answers).pdf', 720], ['Assignment', 'Review: Concept map', 5004]] },
].map((m, mi) => ({
  id: m.id, name: m.name,
  items: m.items.map(([type, title, ref], i) => {
    const id = 600 + mi * 10 + i;
    return {
      id, module_id: m.id, title, type, html_url: `${P}/courses/101/modules/items/${id}`,
      ...(type === 'Page' ? { page_url: ref } : type === 'ExternalUrl' ? { external_url: 'https://example.edu/mitosis' } : { content_id: ref }),
    };
  }),
}));
const ITEMS = MODULES.flatMap((m) => m.items);

const SIGNAL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" font-family="Lato,Arial" font-size="15">
<rect width="640" height="260" rx="14" fill="#F4F7F5"/><path d="M40 120h560" stroke="#7BA889" stroke-width="10" stroke-linecap="round"/>
<rect x="250" y="70" width="34" height="100" rx="12" fill="#127A1B"/><circle cx="267" cy="52" r="16" fill="#E8A33D"/>
<path d="M267 170v40M267 210h120" stroke="#2D3B45" stroke-width="3" fill="none" marker-end="url(#a)"/>
<defs><marker id="a" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0l10 5-10 5z" fill="#2D3B45"/></marker></defs>
<rect x="396" y="190" width="170" height="40" rx="20" fill="#fff" stroke="#2D3B45" stroke-width="2"/><text x="418" y="215" fill="#2D3B45">Cellular response</text>
<text x="292" y="58" fill="#2D3B45">Signal (ligand)</text><text x="300" y="112" fill="#2D3B45">Receptor</text><text x="60" y="104" fill="#527A62">Plasma membrane</text></svg>`;

const PAGES = {
  'how-cells-talk': { title: 'Overview: How cells talk', body: `<p>This week we follow a signal from the outside of a cell all the way to a change in what the cell does. Keep three steps in mind: <strong>reception</strong>, <strong>transduction</strong> and <strong>response</strong>.</p>
<p><img src="/courses/101/files/790/preview" alt="A ligand binding a receptor in the membrane"></p>
<h3>Before Thursday's lecture</h3><ul><li>Read chapter 11.1 to 11.3 (about 40 minutes).</li><li>Watch the 8-minute G protein video in Files.</li><li>Bring one question about second messengers.</li></ul>
<h3>Key terms</h3><table><tr><th>Term</th><th>In one line</th></tr><tr><td>Ligand</td><td>The signal molecule that binds a receptor.</td></tr><tr><td>Kinase</td><td>An enzyme that adds a phosphate group.</td></tr><tr><td>cAMP</td><td>A common second messenger inside the cell.</td></tr></table>
<p>Questions? Post them in <a href="/courses/101/discussion_topics/8001">Discussion: Hormones in the news</a>.</p>` },
  'membrane-reading-guide': { title: 'Reading guide: Membrane structure', body: '<p>Read chapter 7 and answer the five prompts at the end.</p>' },
  'mitosis-study-guide': { title: 'Study guide: Mitosis checkpoints', body: '<p>Know the G1, G2 and M checkpoints and what each one checks.</p>' },
  'final-study-guide': { title: 'Final exam study guide', body: '<p>The final covers weeks 1 to 8. Focus on signaling and the cell cycle.</p>' },
};
const ASSIGNMENTS = {
  5001: { name: 'Lab report 4: Osmosis', points_possible: 20, description: '<p>Write up your potato-core osmosis lab. Include your hypothesis, a data table, one graph of mass change against concentration, and a two-paragraph discussion.</p><ul><li>Use the template in Files.</li><li>Cite the lab manual.</li></ul>' },
  4003: { name: 'Lab report 3: Diffusion', points_possible: 20, description: '<p>Diffusion lab write-up.</p>', submission: { workflow_state: 'graded', score: 19, submitted_at: '2026-11-30T12:00:00Z' } },
  5003: { name: 'Problem set: Cell cycle timing', points_possible: 15, description: '<p>Six short problems on cell cycle timing.</p>' },
  5004: { name: 'Review: Concept map', points_possible: 10, description: '<p>Build one concept map that links every unit.</p>' },
};
const FILES = { 711: 'Lecture 11 slides: Transport.pdf', 713: 'Lecture 13 slides: Signal transduction.pdf', 714: 'Lecture 14 slides: Second messengers.pdf', 715: 'Lecture 15 slides: The cell cycle.pdf', 720: 'Practice final (with answers).pdf', 730: 'Lab report template.docx', 731: 'Syllabus Fall 2026.pdf' };

/** Planner items around "today", in the Canvas planner API shape. */
export function plannerItems(now) {
  const at = (days, h = 23, m = 59) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
  const rows = [
    [101, 'assignment', 5001, 'Lab report 4: Osmosis', 0, 20, false],
    [102, 'assignment', 5102, 'Problem set 8: Series', 0, 30, false],
    [104, 'discussion_topic', 8401, 'Reflection: Memory and sleep', 0, 5, true],
    [105, 'assignment', 5501, 'Essay draft: Rhetorical analysis', 1, 50, false],
    [103, 'quiz', 7301, 'Quiz 6: The Silk Road', 2, 15, false],
    [106, 'assignment', 5601, 'Pre-lab: Titration', 3, 10, false],
    [101, 'discussion_topic', 8001, 'Discussion: Hormones in the news', 1, 5, false],
  ];
  return rows.map(([course, type, id, title, days, points, done]) => {
    const c = COURSES.find((x) => x.id === course);
    const path = type === 'quiz' ? 'quizzes' : type === 'discussion_topic' ? 'discussion_topics' : 'assignments';
    return { course_id: course, context_name: c.name, plannable_id: id, plannable_type: type, plannable_date: at(days),
      plannable: { id, title, due_at: at(days), points_possible: points }, html_url: `/courses/${course}/${path}/${id}`,
      submissions: { submitted: done, graded: false, missing: false }, planner_override: null };
  });
}

export const ASSIGNMENT_GROUPS_101 = [
  { id: 1, name: 'Labs', group_weight: 30, rules: { drop_lowest: 1 }, assignments: [
    { id: 11, name: 'Lab 1: Microscope skills', points_possible: 20, submission: { score: 18, workflow_state: 'graded' } },
    { id: 12, name: 'Lab 2: Cell structure', points_possible: 20, submission: { score: 10, workflow_state: 'graded' } },
    { id: 4003, name: 'Lab 3: Transport', points_possible: 20, submission: { score: 19, workflow_state: 'graded' } },
    { id: 5001, name: 'Lab report 4: Osmosis', points_possible: 20, submission: { score: null, workflow_state: 'unsubmitted' } }] },
  { id: 2, name: 'Quizzes', group_weight: 20, assignments: [
    { id: 7008, name: 'Quiz 8: Transport', points_possible: 10, submission: { score: 9, workflow_state: 'graded' } },
    { id: 7001, name: 'Quiz 9: Membranes', points_possible: 10, submission: { score: 8, workflow_state: 'graded' } }] },
  { id: 3, name: 'Midterm', group_weight: 20, assignments: [{ id: 31, name: 'Midterm exam', points_possible: 100, submission: { score: 84, workflow_state: 'graded' } }] },
  { id: 4, name: 'Final exam', group_weight: 30, assignments: [{ id: 41, name: 'Final exam', points_possible: 100, submission: null }] },
];

/** JSON for Canvas API paths, or undefined. `now` sets due dates relative to "today". */
export function canvasApi(pathname, search, now) {
  const at = (days, h = 23, m = 59) => { const d = new Date(now); d.setDate(d.getDate() + days); d.setHours(h, m, 0, 0); return d.toISOString(); };
  if (pathname === '/api/v1/users/self/courses') return coursesApi;
  if (pathname === '/api/v1/planner/items') return plannerItems(now);
  if (pathname === '/api/v1/users/self/todo') return [];
  if (/^\/api\/v1\/courses\/\d+\/enrollments$/.test(pathname)) return [];
  if (pathname === '/api/v1/courses/101/assignment_groups') return ASSIGNMENT_GROUPS_101;
  let m = /^\/api\/v1\/courses\/101\/(.+)$/.exec(pathname);
  if (!m) return undefined;
  const rest = m[1];
  if (rest === 'modules') return MODULES;
  if (rest === 'pages') return Object.entries(PAGES).map(([url, p]) => ({ url, title: p.title }));
  if (rest === 'files') return Object.entries(FILES).map(([id, display_name]) => ({ id: Number(id), display_name }));
  if (rest === 'assignments') return Object.entries(ASSIGNMENTS).map(([id, a]) => ({ id: Number(id), name: a.name }));
  if (rest === 'module_item_sequence') {
    const q = new URLSearchParams(search);
    const type = q.get('asset_type'); const id = q.get('asset_id');
    const i = ITEMS.findIndex((it) => (type === 'ModuleItem' ? String(it.id) === id : it.type === type && String(it.content_id) === id));
    return { items: i < 0 ? [] : [{ prev: ITEMS[i - 1] ?? null, current: ITEMS[i], next: ITEMS[i + 1] ?? null }] };
  }
  if ((m = /^pages\/(.+)$/.exec(rest))) {
    const p = PAGES[decodeURIComponent(m[1])];
    return p && { title: p.title, body: p.body, updated_at: at(-2, 9, 15), html_url: `${P}/courses/101/pages/${m[1]}` };
  }
  if ((m = /^assignments\/(\d+)$/.exec(rest))) {
    const a = ASSIGNMENTS[m[1]];
    return a && { id: Number(m[1]), due_at: m[1] === '5001' ? at(0) : at(3), html_url: `${P}/courses/101/assignments/${m[1]}`, submission_types: ['online_upload'], submission: { workflow_state: 'unsubmitted' }, ...a };
  }
  if ((m = /^files\/(\d+)$/.exec(rest))) {
    const name = FILES[m[1]];
    return name && { id: Number(m[1]), display_name: name, size: 2_480_000 + Number(m[1]) * 1000, 'content-type': name.endsWith('.pdf') ? 'application/pdf' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', url: `${P}/files/${m[1]}/download`, updated_at: at(-3, 14, 5) };
  }
  if (rest === 'discussion_topics/8001') return { title: 'Discussion: Hormones in the news', message: '<p>Find one news story about a hormone or drug that acts through a cell-surface receptor. Explain the signaling pathway in 150 words, then reply to two classmates.</p>', posted_at: at(-4, 10, 0), author: { display_name: 'Dr. Maya Okafor' } };
  return undefined;
}

export const SIGNAL_IMAGE = SIGNAL_SVG;

// ------------------------------------------------------------------ markup

const ICON = {
  account: '<circle cx="12" cy="12" r="11" fill="currentColor" opacity=".18"/>',
  dashboard: '<path d="M3 13a9 9 0 0 1 18 0M12 13l4-5" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="12" cy="13" r="1.8" fill="currentColor"/><path d="M4 18h16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  courses: '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v15H5.5A1.5 1.5 0 0 1 4 17.5zM13 4h5.5A1.5 1.5 0 0 1 20 5.5v12a1.5 1.5 0 0 1-1.5 1.5H13z" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  inbox: '<path d="M3.5 13.5 6 5h12l2.5 8.5V19H3.5zM3.5 13.5H9l1 2h4l1-2h5.5" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round"/>',
  history: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  help: '<circle cx="12" cy="12" r="8.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5v.7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><circle cx="12" cy="17" r="1.1" fill="currentColor"/>',
};
const svg = (name, size = 26) => `<svg class="ic-icon-svg" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICON[name]}</svg>`;
const TYPE = {
  Page: '<path d="M6 3h8l4 4v14H6z" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M9 11h6M9 14h6M9 17h4" stroke="currentColor" stroke-width="1.6"/>',
  File: '<path d="M6 3h8l4 4v14H6z" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M14 3v4h4" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  Assignment: '<rect x="5" y="4" width="14" height="17" rx="2" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M9 4h6v3H9zM8.5 12l2 2 4-4" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  Quiz: '<path d="M5 4h14v16H5z" stroke="currentColor" stroke-width="1.6" fill="none"/><path d="M8 9h1M8 13h1M8 17h1M11 9h5M11 13h5M11 17h5" stroke="currentColor" stroke-width="1.6"/>',
  Discussion: '<path d="M4 5h12v9H9l-4 3v-3H4zM18 9h2v9h-1v3l-3-3h-5v-2" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linejoin="round"/>',
  ExternalUrl: '<path d="M10 14 20 4M14 4h6v6M18 14v6H4V6h6" stroke="currentColor" stroke-width="1.6" fill="none"/>',
};
const typeIcon = (t) => `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">${TYPE[t]}</svg>`;

const BASE_CSS = `
*{box-sizing:border-box}html,body{margin:0;height:100%}body{font:16px/1.5 Lato,"Helvetica Neue",Arial,sans-serif;color:#2D3B45;background:#fff}
a{color:#0374B5;text-decoration:none}a:hover{text-decoration:underline}button{font:inherit}
#application{display:flex;min-height:100%}
#header.ic-app-header{position:fixed;inset:0 auto 0 0;width:84px;background:var(--ic-brand-global-nav-bgd,#2D3B45);display:flex;flex-direction:column;align-items:center;z-index:2}
.ic-app-header__logomark-container{height:84px;width:100%;display:grid;place-items:center;border-bottom:1px solid rgba(255,255,255,.15)}
.school-logo{width:46px;height:46px;border-radius:12px;background:#fff;display:grid;place-items:center;color:#2D3B45;font:900 15px/1 Lato,Arial;letter-spacing:-.5px}
.ic-app-header__main-navigation{width:100%}.ic-app-header__menu-list{list-style:none;margin:0;padding:0}
.ic-app-header__menu-list-link{display:flex;flex-direction:column;align-items:center;gap:4px;padding:11px 0 10px;color:var(--ic-brand-global-nav-menu-item__text-color,#fff);font-size:12px;text-decoration:none!important}
.ic-app-header__menu-list-link .ic-icon-svg{fill:none;color:var(--ic-brand-global-nav-ic-icon-svg-fill,#fff)}
.ic-app-header__menu-list-item--active .ic-app-header__menu-list-link{background:#fff;color:var(--ic-brand-global-nav-menu-item__text-color--active,#0374B5)}
.ic-app-header__menu-list-item--active .ic-app-header__menu-list-link .ic-icon-svg{color:var(--ic-brand-global-nav-ic-icon-svg-fill--active,#0374B5)}
.menu-item__text{line-height:1.1}.avatar{width:30px;height:30px;border-radius:50%;background:#E2E6E9;color:#2D3B45;display:grid;place-items:center;font-weight:700;font-size:12px;border:2px solid #fff}
#wrapper.ic-Layout-wrapper{margin-left:84px;flex:1;min-width:0;display:flex;flex-direction:column}
.ic-app-nav-toggle-and-crumbs{display:flex;align-items:center;gap:16px;height:66px;padding:0 24px;border-bottom:1px solid #C7CDD1}
.hamburger{width:22px;height:16px;background:linear-gradient(#0374B5,#0374B5) 0 0/100% 2.5px,linear-gradient(#0374B5,#0374B5) 0 50%/100% 2.5px,linear-gradient(#0374B5,#0374B5) 0 100%/100% 2.5px;background-repeat:no-repeat}
#breadcrumbs ul{display:flex;list-style:none;margin:0;padding:0;font-size:16px}#breadcrumbs li+li::before{content:"›";margin:0 10px;color:#6B7780}
#main.ic-Layout-columns{display:flex;flex:1;min-height:0}
#left-side.ic-app-course-menu{width:180px;flex:none;padding:20px 0 0 24px}
#section-tabs{list-style:none;margin:0;padding:0}#section-tabs a{display:block;padding:5px 10px;margin-bottom:3px;border-left:3px solid transparent;font-size:15px}
#section-tabs a.active{border-left-color:#2D3B45;color:#2D3B45;font-weight:600}
#not_right_side.ic-app-main-content{flex:1;min-width:0}
#content.ic-Layout-contentMain{padding:24px 28px 48px}
.ic-Dashboard-header__layout{display:flex;align-items:center;justify-content:space-between;padding-bottom:14px;border-bottom:1px solid #C7CDD1;margin-bottom:24px}
h1{font-size:28px;font-weight:300;margin:0;line-height:1.2}
.kebab{width:38px;height:38px;border:1px solid #C7CDD1;border-radius:4px;background:#F5F5F5;color:#2D3B45}
#DashboardCard_Container .ic-DashboardCard__box__container{display:flex;flex-wrap:wrap;gap:0}
.ic-DashboardCard{width:262px;margin:0 36px 40px 0;background:#fff;border-radius:4px;box-shadow:0 2px 5px rgba(0,0,0,.3);overflow:hidden}
.ic-DashboardCard__header{position:relative}.ic-DashboardCard__header_hero{height:146px}
.ic-DashboardCard__header-button{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(255,255,255,.9);color:#2D3B45}
.ic-DashboardCard__header_content{padding:12px 16px 4px}
.ic-DashboardCard__header-title{margin:0;font-size:16px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ic-DashboardCard__header-subtitle,.ic-DashboardCard__header-term{font-size:14px;color:#6B7780;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.ic-DashboardCard__action-container{display:flex;gap:20px;padding:10px 16px 14px;color:#6B7780}
.ic-DashboardCard__action-container svg{display:block}
#right-side-wrapper{width:310px;flex:none;padding:24px 24px 24px 0}
#right-side h2{font-size:18px;font-weight:400;margin:0 0 10px;padding-bottom:8px;border-bottom:1px solid #C7CDD1}
.to-do-list{list-style:none;margin:0 0 26px;padding:0}.to-do-list li{display:flex;gap:10px;padding:9px 0;font-size:14px}
.to-do-list li svg{flex:none;color:#2D3B45;margin-top:2px}.todo-details__context,.todo-meta{display:block;font-size:12.5px;color:#6B7780}
.Button{display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:8px 14px;border:1px solid #C7CDD1;border-radius:4px;background:#F5F5F5;color:#2D3B45;font-size:15px;cursor:pointer}
.button-sidebar-wide{width:100%;margin-bottom:12px}
.Button--primary{background:#0374B5;border-color:#0374B5;color:#fff}
.module-toolbar{display:flex;justify-content:flex-end;gap:8px;margin-bottom:18px}
.context_module{border:1px solid #C7CDD1;border-radius:4px;margin-bottom:24px;overflow:hidden}
.ig-header{display:flex;align-items:center;gap:10px;padding:12px 16px;background:#F5F5F5;border-bottom:1px solid #C7CDD1;font-weight:700}
.ig-list{list-style:none;margin:0;padding:0}.context_module_item+.context_module_item{border-top:1px solid #C7CDD1}
.ig-row{display:flex;align-items:center;gap:12px;padding:11px 16px;background:#fff}
.ig-row .type_icon{color:#6B7780;display:flex}.ig-info{flex:1;min-width:0}.ig-title{font-size:15px}
.ig-details{display:flex;gap:16px;font-size:13px;color:#6B7780}
.module-item-status{width:20px;height:20px;border-radius:50%;border:2px solid #C7CDD1}.module-item-status.done{border-color:#127A1B;background:#127A1B}
#grades_summary{width:100%;border-collapse:collapse;font-size:14px}#grades_summary th,#grades_summary td{padding:12px 10px;border-bottom:1px solid #C7CDD1;text-align:left}
#grades_summary thead th{font-weight:700;border-bottom:2px solid #C7CDD1}.context{display:block;font-size:12.5px;color:#6B7780}
.final_grade{font-size:20px;font-weight:700;margin:0 0 6px}.grade-aside{border:1px solid #C7CDD1;border-radius:4px;padding:16px}
`;

function nav(active) {
  const items = [['account', 'Account'], ['dashboard', 'Dashboard'], ['courses', 'Courses'], ['calendar', 'Calendar'], ['inbox', 'Inbox'], ['history', 'History'], ['help', 'Help']];
  return `<header id="header" class="ic-app-header"><div class="ic-app-header__logomark-container"><span class="school-logo">NU</span></div>
<nav class="ic-app-header__main-navigation" aria-label="Global"><ul class="ic-app-header__menu-list">${items.map(([id, label]) =>
  `<li class="ic-app-header__menu-list-item${id === active ? ' ic-app-header__menu-list-item--active' : ''}"><a id="global_nav_${id === 'account' ? 'profile' : id}_link" class="ic-app-header__menu-list-link" href="/${id === 'dashboard' ? '' : id}">
  <div class="menu-item-icon-container">${id === 'account' ? `<span class="avatar">${STUDENT.initials}</span>` : svg(id)}</div><div class="menu-item__text">${label}</div></a></li>`).join('')}</ul></nav></header>`;
}

function shell({ title, active, crumbs, body, right = '', left = '' }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${title}</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lato:wght@300;400;700;900&display=block"><style>${BASE_CSS}</style></head>
<body class="${active === 'dashboard' ? 'dashboard-is-planner' : 'context-course_101'}"><div id="application" class="ic-app">${nav(active)}
<div id="wrapper" class="ic-Layout-wrapper">${crumbs ? `<div class="ic-app-nav-toggle-and-crumbs"><span class="hamburger" aria-hidden="true"></span>
<nav id="breadcrumbs" aria-label="breadcrumbs"><ul>${crumbs.map((c) => `<li><a href="#">${c}</a></li>`).join('')}</ul></nav></div>` : ''}
<div id="main" class="ic-Layout-columns">${left}<div id="not_right_side" class="ic-app-main-content"><div id="content-wrapper"><div id="content" class="ic-Layout-contentMain">${body}</div></div></div>
${right ? `<div id="right-side-wrapper"><aside id="right-side">${right}</aside></div>` : ''}</div></div></div></body></html>`;
}

const actions = '<nav class="ic-DashboardCard__action-container">' + ['Page', 'Assignment', 'Discussion', 'File'].map((t) => typeIcon(t)).join('') + '</nav>';

/** `bare`: no right-hand column (no To Do, Coming Up or View Grades) and no breadcrumb bar, for the
 * before/after hero, so the two halves line up from the top of the page down. */
export function dashboardPage(todos, { bare = false } = {}) {
  const cards = COURSES.map((c) => `<div class="ic-DashboardCard"><div class="ic-DashboardCard__header"><span class="screenreader-only" hidden>${c.name}</span>
<div class="ic-DashboardCard__header_hero" style="background-color:${c.color}"></div><button class="ic-DashboardCard__header-button" aria-label="Choose a color">⋮</button>
<a class="ic-DashboardCard__link" href="/courses/${c.id}"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span style="color:${c.color}">${c.name}</span></h3>
<div class="ic-DashboardCard__header-subtitle">${c.code}-00${c.id % 10}</div><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a></div>${actions}</div>`).join('');
  const right = `<div class="Sidebar__TodoListContainer"><h2 class="todo-list-header">To Do</h2><ul class="to-do-list">${todos.map((t) =>
    `<li>${typeIcon('Assignment')}<div><a href="${t.url}">${t.title}</a><span class="todo-details__context">${t.course}</span><span class="todo-meta">${t.meta}</span></div></li>`).join('')}</ul></div>
<div class="coming_up"><h2>Coming Up</h2><ul class="to-do-list"><li>${typeIcon('Discussion')}<div><a href="#">Office hours moved</a><span class="todo-details__context">MATH 221</span></div></li></ul></div>
<a class="Button button-sidebar-wide" href="/grades">View Grades</a>`;
  return shell({ title: 'Dashboard', active: 'dashboard', crumbs: bare ? null : ['Dashboard'], right: bare ? '' : right,
    body: `<div id="dashboard" class="ic-dashboard-app"><div class="ic-Dashboard-header"><div class="ic-Dashboard-header__layout"><h1 class="ic-Dashboard-header__title">Dashboard</h1><button class="kebab" aria-label="Dashboard options">⋮</button></div></div>
<div id="DashboardCard_Container"><div class="ic-DashboardCard__box"><div class="ic-DashboardCard__box__container">${cards}</div></div></div></div>` });
}

const COURSE_TABS = ['Home', 'Announcements', 'Modules', 'Assignments', 'Discussions', 'Grades', 'People', 'Pages', 'Files', 'Syllabus'];
const courseNav = (active) => `<div id="left-side" class="ic-app-course-menu"><nav aria-label="Courses Navigation Menu"><ul id="section-tabs">${COURSE_TABS.map((t) =>
  `<li class="section"><a href="/courses/101/${t.toLowerCase()}" class="${t.toLowerCase()}${t === active ? ' active' : ''}">${t}</a></li>`).join('')}</ul></nav></div>`;

export function modulesPage(now) {
  const due = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const detail = { 5001: [`Due ${due(0)}`, '20 pts'], 4003: ['18 / 20 pts'], 5003: [`Due ${due(3)}`, '15 pts'], 7001: [`Due ${due(-2)}`, '10 pts'], 7008: ['9 / 10 pts'], 8001: [`Due ${due(1)}`, '5 pts'] };
  const mods = MODULES.map((m, mi) => `<div class="context_module" id="context_module_${m.id}"><div class="ig-header"><span aria-hidden="true">▾</span><span class="name ig-header-title">${m.name}</span></div>
<ul class="ig-list items context_module_items">${m.items.map((it) => `<li class="context_module_item" id="context_module_item_${it.id}"><div class="ig-row">
<span class="type_icon">${typeIcon(it.type)}</span><div class="ig-info"><div class="module-item-title"><span class="item_name"><a class="ig-title title item_link" href="/courses/101/modules/items/${it.id}">${it.title}</a></span></div>
<div class="ig-details">${(detail[it.content_id] ?? []).map((d) => `<span>${d}</span>`).join('')}</div></div><span class="module-item-status${mi === 0 || (mi === 1 && it.type === 'Page') ? ' done' : ''}"></span></div></li>`).join('')}</ul></div>`).join('');
  return shell({ title: 'BIO 201: Modules', active: 'courses', crumbs: ['BIO 201', 'Modules'], left: courseNav('Modules'),
    body: `<div class="module-toolbar"><button class="Button">Collapse All</button><button class="Button">View Progress</button></div><div id="context_modules">${mods}</div>` });
}

export function gradesPage(now) {
  const due = (days) => { const d = new Date(now); d.setDate(d.getDate() + days); return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
  const rows = [['Lab 1: Microscope skills', 'Labs', -40, '18', '20'], ['Lab 2: Cell structure', 'Labs', -30, '10', '20'], ['Lab 3: Transport', 'Labs', -14, '19', '20'],
    ['Lab report 4: Osmosis', 'Labs', 0, '-', '20'], ['Quiz 8: Transport', 'Quizzes', -9, '9', '10'], ['Quiz 9: Membranes', 'Quizzes', -2, '8', '10'],
    ['Midterm exam', 'Midterm', -21, '84', '100'], ['Final exam', 'Final exam', 9, '-', '100']];
  return shell({ title: 'Grades for Alex Rivera: BIO 201', active: 'courses', crumbs: ['BIO 201', 'Grades', STUDENT.name], left: courseNav('Grades'),
    right: `<div id="student-grades-right-content" class="grade-aside"><div class="final_grade">Total: 86.25%</div><div class="context">Grades are weighted by group</div></div>`,
    body: `<h1 style="margin-bottom:20px">Grades for ${STUDENT.name}</h1><table id="grades_summary" class="editable"><thead><tr><th>Name</th><th>Due</th><th>Score</th><th>Out of</th></tr></thead><tbody>${rows.map(([n, g, d, s, o]) =>
      `<tr class="student_assignment"><th class="title"><a href="#">${n}</a><span class="context">${g}</span></th><td class="due">${due(d)}</td><td class="assignment_score">${s}</td><td class="possible">${o}</td></tr>`).join('')}</tbody></table>` });
}
