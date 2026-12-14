import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { contrast } from '../src/features/themes/contrast';
import { buildLmsPageCss } from '../src/features/themes/css';
import { BUILT_IN_THEMES, DEFAULT_DARK } from '../src/features/themes/presets';
import type { Theme } from '../src/features/themes/types';

const calendarCss = readFileSync(new URL('../public/canvas-calendar.css', import.meta.url), 'utf8');
const photoUrl = 'data:image/svg+xml,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><path fill="white" d="M0 0h800v600H0z"/><path d="M0 0h400v600H0z"/></svg>',
);
const photoTheme: Theme = {
  ...DEFAULT_DARK,
  name: 'Custom image',
  background: { src: 'img:test', brightness: 100, blur: 0, dim: 0 },
};
const dashboardSidebar = `
  <div id="right-side-wrapper"><aside id="right-side"><h2 data-read>To Do</h2>
    <ul class="to-do-list"><li><a href="#"><div class="todo-details">
      <b class="todo-details__title" data-read>Lab report</b>
      <p class="todo-details__context" data-read>BIO 201</p><p data-read>Due Friday</p>
    </div></a></li></ul>
  </aside></div>`;
const coursesTray = `
  <div role="dialog" aria-label="Courses" class="fixture-tray" data-surface="surface">
    <div class="fixture-tray__content" data-surface="surface">
      <div class="tray-with-space-for-global-nav" data-surface="surface">
        <h2 class="fixture-heading" data-read>Courses</h2><a href="/courses" data-read>All Courses</a>
        <a href="/courses/101" data-read>Cell Biology</a>
      </div>
    </div>
  </div>`;
const discussionToolbar = `
  <div class="fixture-view" data-surface="surface">
    <input data-testid="search-filter" aria-label="Search replies">
    <button class="fixture-baseButton" data-surface="surface2"><span class="fixture-baseButton__content" data-surface="surface2" data-read>View Split Screen</span></button>
    <button class="fixture-baseButton" data-testid="ExpandCollapseThreads-button" aria-expanded="true" data-surface="surface2">
      <span class="fixture-baseButton__content" data-surface="surface2" data-read>Collapse Threads</span>
    </button>
    <button class="fixture-baseButton" data-color="primary"><span class="fixture-baseButton__content" data-preserve-fill>Reply</span></button>
  </div>`;

// The current Canvas discussion renderer uses .userMessage > .user_content for both the
// prompt and student replies. Include a legacy reply and samples from other common views.
const views = {
  Discussion: `
    <h1 data-read>Compare the two readings</h1>
    <div id="discussion-redesign-layout"><div id="discussion-drawer-layout">${discussionToolbar}
      <div data-testid="discussions-split-screen-view-content" data-surface="surface"><h2 data-read>Thread replies</h2></div>
    </div></div>
    <div class="userMessage"><div class="user_content"><p data-read>Start with the second chapter.</p></div></div>
    <div data-entry-wrapper-id="123"><a href="#" data-read>Alex Rivera</a>
      <time class="text-muted" data-read>Dec 14</time>
      <div class="userMessage"><div class="user_content" data-resource-type="discussion_entry">
        <p data-read>I found the second example clearer. <a href="#" data-read>Here is the reference.</a></p>
        <blockquote data-read>Compare both examples.</blockquote><pre><code data-read>value = 2</code></pre>
        <p><span style="color: #000" data-read>Text pasted from a document.</span></p>
        <p><span style="background-color: #ffecad" data-read>Highlighted note.</span></p>
      </div></div>
    </div>
    <article class="discussion-entry"><div class="entry-content"><p data-read>Older reply</p></div></article>
    <textarea aria-label="Reply" data-read>Draft reply</textarea>`,
  Announcements: `
    <div class="discussions-v2__container-image"><a href="#" data-read>Office hours moved</a></div>
    <div id="discussion-redesign-layout"><div id="discussion-drawer-layout">
      <div class="userMessage"><div class="user_content"><p data-read>We will meet on Friday.</p></div></div>
      <div role="tablist" data-surface="surface"><button role="tab" aria-selected="true" data-read data-surface="surface2">Announcement</button>
        <button role="tab" aria-selected="false" data-read data-surface="surface">Replies</button></div>
      ${discussionToolbar}
    </div></div>`,
  Dashboard: `
    <div class="ic-Dashboard-header"><h1 data-read>Dashboard</h1></div>
    <div id="DashboardCard_Container"><article class="ic-DashboardCard" data-surface="surface">
      <a class="ic-DashboardCard__link" href="#"><div class="ic-DashboardCard__header_content">
        <h3 class="ic-DashboardCard__header-title" data-read>Cell Biology</h3>
        <div class="ic-DashboardCard__header-subtitle" data-read>BIO 201</div>
      </div></a></article></div>`,
  Modules: `
    <div class="context_module"><div class="ig-header" data-read>Week 3</div><ul class="ig-list">
      <li class="context_module_item"><div class="ig-row"><a class="ig-title" href="#" data-read>Lab notes</a>
        <span class="ig-details" data-read>Due Friday</span></div></li>
    </ul></div>`,
  Assignments: `
    <div class="header-bar"><h1 data-read>Lab report</h1><button class="Button Button--primary" data-read>Start assignment</button></div>
    <div class="show-content user_content"><p data-read>Describe your observations.</p><a href="#" data-read>Download rubric</a></div>`,
  'Course Pages': `
    <div class="show-content user_content"><h1 data-read>Week 3 reading</h1><p data-read>Read the first section.</p>
      <table><tbody><tr><th data-read>Chapter</th><td data-read>Transport</td></tr></tbody></table>
    </div>`,
  Grades: `
    <table id="grades_summary"><tbody><tr class="student_assignment"><th><a href="#" data-read>Lab report</a>
      <span class="context" data-read>Labs</span></th><td data-read>18 / 20</td></tr></tbody></table>`,
  Calendar: `
    <div id="calendar-app"><div class="fc-toolbar"><h2 data-read>December 2026</h2></div>
      <div class="fc-view-container"><span class="fc-day-number" data-read>14</span>
        <a href="#" class="fc-event"><span class="fc-title" data-read>Office hours</span></a>
      </div></div>`,
  Files: `
    <div id="files-table" role="table"><div role="row" class="fixture-view-row"><div role="cell">
      <a href="#" data-read>Week 3 reading.pdf</a><span class="text-muted" data-read>2 MB</span>
    </div></div></div>`,
};

for (const [view, body] of Object.entries(views)) {
  test(`${view} text stays readable across the Canvas themes`, async ({ page }) => {
    await page.setContent(`<!doctype html><style>
      body{color:#2d3b45;background:#fff}
      .Button--primary{background:var(--ic-brand-button--primary-bgd);color:var(--ic-brand-button--primary-text)}
      .to-do-list .todo-details>p{color:#6b7780}
      .fixture-tray,.fixture-tray__content,.fixture-view,.fixture-baseButton,.fixture-baseButton__content,[role="tablist"],[role="tab"],
      [data-testid="discussions-split-screen-view-content"]{background:#fff;color:#2d3b45}
      .fixture-tray .fixture-heading{color:#2d3b45}
      [data-color="primary"]>.fixture-baseButton__content{background:#0747a6;color:#fff}
    </style><style>${calendarCss}</style><style id="bookie-theme"></style>
    <div id="application"><div id="wrapper">
      <nav class="ic-app-nav-toggle-and-crumbs" id="breadcrumbs"><ul><li><a href="#" data-read>Course</a></li>
        <li><a href="#" data-read>${view}</a></li></ul></nav>
      <main id="main"><div id="left-side" class="ic-app-course-menu"><ul id="section-tabs">
        <li><a href="#" data-read>Home</a></li></ul></div>
        <div id="not_right_side"><div id="content-wrapper"><div id="content" class="ic-Layout-contentMain">${body}</div></div></div>
        ${view === 'Dashboard' ? dashboardSidebar : ''}
      </main>
    </div></div>${view === 'Dashboard' ? coursesTray : ''}`);

    for (const theme of [...BUILT_IN_THEMES, photoTheme]) {
      const css = buildLmsPageCss(theme, 'canvas', { backgroundUrl: theme.background ? photoUrl : null });
      const result = await page.evaluate((css) => {
        document.getElementById('bookie-theme')!.textContent = css;
        const pixel = document.createElement('canvas').getContext('2d')!;
        const readColor = (color: string) => {
          pixel.clearRect(0, 0, 1, 1);
          pixel.fillStyle = color;
          pixel.fillRect(0, 0, 1, 1);
          const [red, green, blue, opacity] = pixel.getImageData(0, 0, 1, 1).data;
          return { hex: '#' + [red, green, blue].map((value) => value!.toString(16).padStart(2, '0')).join(''), opacity };
        };
        const samples = [...document.querySelectorAll('[data-read]')].map((element) => {
          const label = element.textContent?.trim();
          const foreground = readColor(getComputedStyle(element).color).hex;
          for (let parent: Element | null = element; parent && !parent.matches('#wrapper, #main'); parent = parent.parentElement) {
            const style = getComputedStyle(parent);
            if (style.backgroundImage !== 'none') break;
            const background = readColor(style.backgroundColor);
            if (background.opacity === 255) return { label, foreground, background: background.hex };
          }
          return { label, foreground, background: null };
        });
        return {
          samples,
          surfaces: [...document.querySelectorAll<HTMLElement>('[data-surface]')].map((element) => ({
            name: element.getAttribute('aria-label') ?? element.textContent?.trim(),
            token: element.dataset.surface as 'surface' | 'surface2',
            color: readColor(getComputedStyle(element).backgroundColor).hex,
          })),
          semanticFill: [...document.querySelectorAll('[data-preserve-fill]')].map((element) => getComputedStyle(element).backgroundColor),
          wallpaper: getComputedStyle(document.body, '::before').backgroundImage,
          outerBackground: getComputedStyle(document.getElementById('main')!).backgroundColor,
          contentBackground: readColor(getComputedStyle(document.getElementById('content')!).backgroundColor),
        };
      }, css);

      if (theme.art || theme.background) {
        expect(result.wallpaper, theme.name).toMatch(/^url\(/);
        expect(result.outerBackground, theme.name).toBe('rgba(0, 0, 0, 0)');
      }
      if (view === 'Dashboard' && (theme.art || theme.background)) {
        expect(result.contentBackground.opacity, `${theme.name} dashboard wallpaper`).toBe(0);
      } else {
        expect(result.contentBackground, `${theme.name} content background`).toEqual({ hex: theme.colors.bg.toLowerCase(), opacity: 255 });
      }
      for (const { name, token, color } of result.surfaces) {
        expect(color, `${theme.name}: ${name} surface`).toBe(theme.colors[token].toLowerCase());
      }
      for (const color of result.semanticFill) expect(color, theme.name).toBe('rgb(7, 71, 166)');
      for (const { label, foreground, background } of result.samples) {
        const context = `${theme.name}: ${label}`;
        expect(background, `${context} needs an opaque surface`).not.toBeNull();
        expect(contrast(foreground, background!), context).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}
