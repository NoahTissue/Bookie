import { artUrl, pageArtColors } from './art';
import type { CardColorMode, CardDensity, GridColumns } from '../../core/storage';
import type { Platform } from '../../core/types';
import { contrast, mix } from './contrast';
import { COURSE_SLOTS } from './course-colors';
import { fontStack } from './fonts';
import { HUES } from './hues';
import type { Theme } from './types';

/** The semantic variables from DESIGN.md. */
export function themeVars(theme: Theme): Record<string, string> {
  const c = theme.colors;
  return {
    '--bk-bg': c.bg,
    '--bk-surface': c.surface,
    '--bk-surface-2': c.surface2,
    '--bk-border': c.border,
    '--bk-text': c.text,
    '--bk-muted': c.muted,
    '--bk-accent': c.accent,
    '--bk-accent-text': c.accentText,
    '--bk-accent-soft': mix(c.surface, c.accent, theme.mode === 'dark' ? 0.18 : 0.1),
    '--bk-highlight': c.highlight,
    '--bk-highlight-text': contrast(c.highlight, '#1A1917') >= contrast(c.highlight, '#FFFFFF') ? '#1A1917' : '#FFFFFF',
    '--bk-danger': c.danger,
    '--bk-success': c.success,
    '--bk-font': fontStack(theme.font),
    '--bk-radius': `${theme.radius}px`,
  };
}

/** Basecoat / shadcn token names for extension pages (see DESIGN.md mapping table). */
export function basecoatVars(theme: Theme): Record<string, string> {
  const c = theme.colors;
  return {
    '--background': c.bg,
    '--foreground': c.text,
    '--card': c.surface,
    '--card-foreground': c.text,
    '--popover': c.surface,
    '--popover-foreground': c.text,
    '--primary': c.accent,
    '--primary-foreground': c.accentText,
    '--secondary': c.surface2,
    '--secondary-foreground': c.text,
    '--muted': c.surface2,
    '--muted-foreground': c.muted,
    '--accent': c.surface2,
    '--accent-foreground': c.text,
    '--destructive': c.danger,
    '--border': c.border,
    '--input': c.border,
    '--ring': c.accent,
    '--radius': `${theme.radius}px`,
  };
}

export function varsToCss(vars: Record<string, string>): string {
  return Object.entries(vars).map(([k, v]) => `${k}:${v};`).join('');
}

const I = ' !important';

/** Links that are drawn as buttons, badges or pills bring their own fill and text color;
 * recoloring them paints accent on accent. */
const PLAIN_LINK = 'a:not([class*="utton"],[class*="btn"],[class*="badge"],[class*="label"],[class*="pill"],[role="button"],.ic-app-header__menu-list-link)';

/** Neutral buttons only: primary, success, danger and friends keep their meaning. */
const NEUTRAL_BUTTONS =
  '.Button:not(.Button--primary,.Button--success,.Button--warning,.Button--danger,.Button--link,.Button--icon-action,.Button--icon-action-rev),' +
  '.btn:not(.btn-primary,.btn-success,.btn-warning,.btn-danger,.btn-info,.btn-inverse,.btn-link)';

/** Where instructors write: code, quotes and tables get breathing room and safe contrast. */
const RICH_CONTENT: Partial<Record<Platform, string>> = {
  canvas: '.user_content,.show-content,.entry-content',
  brightspace: '.d2l-htmlblock,.d2l-html-block-rendered',
  blackboard: '.vtbegenerated,.ql-editor',
  moodle: '.no-overflow,.activity-description,.post-content-container',
};

function richContentCss(scope: string, mode: Theme['mode']): string {
  const s = `:is(${scope})`;
  let css = `
${s}{line-height:1.6}
${s} :is(pre,code){background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I};border-radius:6px}
${s} pre{padding:12px 16px;line-height:1.55;overflow:auto}
${s} pre code{padding:0}
${s} blockquote{margin-inline:0;padding:8px 16px;border:0${I};border-radius:8px;background-color:var(--bk-surface-2)${I};color:var(--bk-muted)${I}}
${s} table:not([role="presentation"]) :is(th,td){padding:8px 12px;border-bottom:1px solid var(--bk-border)}`;
  if (mode === 'dark') {
    // Pasted-in black text would vanish on a dark page, and our light text would vanish on a
    // pasted-in pale highlight. Both only happen through inline styles.
    const black = ['#000', 'rgb(0, 0, 0)', 'rgb(0,0,0)', 'black']
      // Instructor HTML spaces this every which way. None of these match `background-color`.
      .flatMap((v) => ['', ' '].flatMap((gap) => [`[style^="color:${gap}${v}" i]`, `[style*=" color:${gap}${v}" i]`, `[style*=";color:${gap}${v}" i]`]))
      .join(',');
    const rgbPrefixes = Array.from({ length: 8 }, (_, i) => `rgb(${i + 18}`);
    const backgrounds = (prefixes: string[]) => prefixes
      .flatMap((v) => [`[style*="background-color: ${v}" i]`, `[style*="background-color:${v}" i]`])
      .join(',');
    const pale = backgrounds(['#a', '#b', '#c', '#d', '#e', '#f', 'yellow', 'white', ...rgbPrefixes]);
    // rgb(19, …) is a dark channel, whereas rgb(191, …) can be a pastel.
    const shortRgb = backgrounds(rgbPrefixes.flatMap((v) => [v + ',', v + ' ']));
    const pastel = `${s} :is(${pale}):not(${shortRgb})`;
    css += `
${s} :is(${black}){color:var(--bk-text)${I}}
${pastel}:not(pre,code,blockquote),${pastel} :not(:is(pre,code,blockquote),:is(pre,code,blockquote) *){color:#1A1917${I}}`;
  }
  return css;
}

/** Canvas paints the current global-nav item solid white with the school color on it. */
const ACTIVE_NAV = '.ic-app-header__menu-list-item.ic-app-header__menu-list-item--active .ic-app-header__menu-list-link';

/** Canvas global-nav items light up in the same hues as Bookie's own icons (DESIGN.md). */
const NAV_HUES = Object.entries({ dashboard: HUES.today, courses: HUES.grades, calendar: HUES.focus, conversations: HUES.notes, history: HUES.streak, groups: HUES.themes })
  .map(([id, hue]) => `#global_nav_${id}_link{--bk-h:${hue}}`)
  .join('');

// The global nav tray is rendered in a portal. Its inner marker survives InstUI class hashes.
const GLOBAL_NAV_TRAY = ':is(.tray-with-space-for-global-nav,:is([role="dialog"],[class*="-tray"]):has(.tray-with-space-for-global-nav),#global_nav_tray_container :is([role="dialog"],[class*="-tray__content"]))';
const DISCUSSION_LAYOUT = ':is(#discussion-redesign-layout,#discussion-drawer-layout)';
// The same toolbar renders on announcements. The search and thread controls identify its
// wrapper while Canvas switches layout between inline and split-screen views.
const DISCUSSION_TOOLBAR = `${DISCUSSION_LAYOUT} :is([role="toolbar"],[class*="-view"],[class*="-flex"],[class*="sticky" i],[style*="sticky" i],div[style*="background"]):has(input[data-testid="search-filter"],[data-testid="ExpandCollapseThreads-button"]):not(:has(.userMessage,[data-entry-wrapper-id]))`;
const INSTUI_BUTTON_CONTENT = '[class*="baseButton__content"]';
const SEMANTIC_INSTUI_BUTTON = ':is([data-color="primary"],[data-color="success"],[data-color="warning"],[data-color="danger"],[data-variant="primary"],[data-variant="success"],[data-variant="warning"],[data-variant="danger"],[data-variant="destructive"])';
const DISCUSSION_BUTTON = `:is(${DISCUSSION_TOOLBAR} :is(button,[role="button"]),${DISCUSSION_LAYOUT} :is([data-testid="ExpandCollapseThreads-button"],[aria-label="View Split Screen" i],[aria-label="View Inline" i])):not(${SEMANTIC_INSTUI_BUTTON})`;

/** InstUI hashes its button styles without exposing the variant. Select known neutral controls. */
const NEUTRAL_INSTUI = [
  '[data-variant="secondary"]', '[data-color="secondary"]',
  '[id*="immersive_reader"]', '.immersive-reader-button', '#discussion_settings',
  '[data-testid="files-search-button"]', '[data-testid="bulk-actions-download-button"]',
  '[data-id="switch-to-old-files-button"]', '[data-testid="mark-all-announcement-read"]',
  'a[href="/files"][tabindex="-1"]', '[aria-label="Immersive Reader" i]',
  '[aria-label="Mark All as Read" i]', '[aria-label="Settings" i]', '[aria-label="All My Files" i]',
].join(',');
const DARK_BUTTONS = `
.button-sidebar-wide:not(.btn-primary,.Button--primary),
#application :is(#conversations,.conversations__header,.conversations__header [class*="-view--inlineBlock"]),
#application #conversations [class*="-view--inlineBlock"]:has([data-testid="mailbox-select"]),
:is(${NEUTRAL_INSTUI}) ${INSTUI_BUTTON_CONTENT}:not(${SEMANTIC_INSTUI_BUTTON} *){background:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I};text-shadow:none${I}}`;

/** Surfaces/text for one platform. Each rule maps onto the LMS's own variables first, then
 * targets its stable layout classes. Kept deliberately conservative: anything not covered
 * keeps the LMS's own styling rather than risking unreadable text. */
const PLATFORM_CSS = {
  canvas: `
:root{--ic-brand-primary:var(--bk-accent);--ic-link-color:var(--bk-accent);--ic-brand-font-color-dark:var(--bk-text);
--ic-brand-global-nav-bgd:var(--bk-surface);--ic-brand-global-nav-ic-icon-svg-fill:var(--bk-muted);
--ic-brand-global-nav-menu-item__text-color:var(--bk-muted);--ic-brand-global-nav-ic-icon-svg-fill--active:var(--bk-accent);
--ic-brand-global-nav-menu-item__text-color--active:var(--bk-accent);--ic-brand-global-nav-avatar-border:var(--bk-border);
--ic-brand-button--primary-bgd:var(--bk-accent);--ic-brand-button--primary-text:var(--bk-accent-text);
--ic-brand-button--secondary-bgd:var(--bk-surface-2);--ic-brand-button--secondary-text:var(--bk-text)}
html,body,#application,#wrapper,#main,#content-wrapper,#not_right_side,#right-side-wrapper,
.ic-Layout-wrapper,.ic-app-main-content{background-color:var(--bk-page-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
#content,#right-side,.ic-Layout-contentMain,#dashboard_header_container,${DISCUSSION_LAYOUT},
.ic-Dashboard-header__layout,#left-side,.ic-app-course-menu,#section-tabs-header-subtitle,#dashboard-planner,
.PlannerApp,.planner-day,.ic-Dashboard-header,.header-bar,.header-bar.page-toolbar,.header-bar.as-course-home{background-color:var(--bk-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
#header,.ic-app-header,.ic-app-header__main-navigation{background:var(--bk-surface)${I};border-inline-end:1px solid var(--bk-border)${I}}
.ic-DashboardCard,.ic-DashboardCard__header_content,.ig-list .ig-row,.ig-header,.item-group-container,.ic-Table,.ic-item-row,
.context_module,.context_module_item,.ui-dialog,.ui-widget-content,.ui-tabs-panel,#grades_summary,#grades_summary tr,
.student_assignment,.discussion-topic,.discussion-entry,.entry-content,.userMessage,.ic-notification,.ic-Action-header,.ic-DashboardCard__action-container,.alert,
${GLOBAL_NAV_TRAY},${DISCUSSION_TOOLBAR},${DISCUSSION_LAYOUT} :is([role="tablist"],[role="tabpanel"],[role="tab"],[data-testid="discussions-split-screen-view-content"]),
.ic-Super-toggle__switch,.ic-flash-info,.ui-menu,.al-options,.ic-Dashboard-Activity,.stream_header,.stream-details,
.module-sequence-footer,.ic-Form-control input,.ic-Input,.question,.summary,.rs-margin-all,
.unpinned-discussions-v2__wrapper,.closed-for-comments-discussions-v2__wrapper,.discussions-v2__container-image,
#calendar-list-holder,#undated-events,#context-list-holder,.fc-toolbar,.fc-head,.fc-widget-header,
table.summary :is(th,td):not([style*="background" i]),.summary :is(th,td):not([style*="background" i]),
#syllabus :is(th,td):not([style*="background" i]),
#files-table,#files-table :is([class*="-view-table"],[class*="-head"],[class*="-view-row"],[class*="-colHeader"]),
.ui-tabs .ui-tabs-nav :is(li.ui-tabs-active,li.ui-state-active,li.ui-tabs-active a,li.ui-state-active a),
[class*="kl_"] :is(.kl_flex_column,.kl_shadow_b3,.kl_panel_content):not([style*="background" i]),.bs-btn-outline-light,.dp-course-link{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
${GLOBAL_NAV_TRAY} :is([class*="-heading"],[class*="-text"]):not(a,a *){color:var(--bk-text)${I}}
${DISCUSSION_LAYOUT} [role="tab"][aria-selected="true"]{background-color:var(--bk-surface-2)${I};border-block-end-color:var(--bk-accent)${I}}
.fc-today{background-color:var(--bk-accent-soft)${I}}
.ic-DashboardCard__header-button-bg{background-color:var(--bk-surface-2)${I}}
.ic-DashboardCard:has(.ic-DashboardCard__header_image) .ic-DashboardCard__header-button-bg{background-color:rgba(0,0,0,.45)${I}}
.ic-app-header .menu-item__badge,#skip_navigation_link{background-color:var(--bk-accent)${I};color:var(--bk-accent-text)${I}}
.mini_month .today .day_number{color:var(--bk-accent-text)${I}}
.ic-DashboardCard__header-subtitle,.ic-DashboardCard__header-term,.ig-details,.text-muted,.muted,.ic-Action-header__Secondary,
.screenreader-only+span,.grade_details,.details,.todo-details__context,.todo-details>p{color:var(--bk-muted)${I}}
${PLAIN_LINK},#section-tabs a,a.ig-title{color:var(--bk-accent)${I}}
.ic-DashboardCard__header-title,h1.course-title,.mini-cal-month-and-year :is(.month_name,.year_number){color:var(--bk-text)${I}}
.ic-DashboardCard__header-title span{color:inherit${I}}
#section-tabs li a.active{background-color:var(--bk-surface-2)${I};border-color:transparent${I};border-radius:6px;color:var(--bk-text)${I}}
input,textarea,select,[class*="-checkboxFacade__facade"],#course_summaries h3{background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
hr,th,td,.ig-header,.ic-Table td,.ic-Table th{border-color:var(--bk-border)${I}}
.user_content,.show-content,h1,h2,h3,h4,h5,h6,label,legend,p,li{color:var(--bk-text)}
.ic-app-nav-toggle-and-crumbs,#breadcrumbs,.ic-app-crumbs,#breadcrumbs li{background-color:var(--bk-bg)${I};border-color:var(--bk-border)${I}}
#breadcrumbs li,#breadcrumbs li a,#breadcrumbs li::after,#breadcrumbs li+li::before{color:var(--bk-muted)${I}}
#breadcrumbs li:last-child,#breadcrumbs li:last-child a{color:var(--bk-text)${I}}
${ACTIVE_NAV}{background-color:var(--bk-surface-2)${I}}
${ACTIVE_NAV} .menu-item__text{color:var(--bk-text)${I}}
${NAV_HUES}
#header .ic-app-header__menu-list-link:hover :is(svg,svg path,.ic-icon-svg),${ACTIVE_NAV} :is(svg,svg path,.ic-icon-svg){fill:var(--bk-h,var(--bk-accent))${I}}
${ACTIVE_NAV} .menu-item-icon-container{color:var(--bk-h,var(--bk-accent))${I}}
${NEUTRAL_BUTTONS},
${DISCUSSION_BUTTON},${DISCUSSION_BUTTON} ${INSTUI_BUTTON_CONTENT},
#grades_summary :is(.toggle_comments_link,.toggle_score_details_link,.toggle_rubric_assessments_link,.toggle_final_grade_info),
a.score_details_link,.ui-button:not(.ui-button-primary,.btn-primary,.Button--primary),
.ic-Action-header__Secondary :is(button,.Button:not(.Button--primary)),[class*="-textInput__facade"]{background:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I};text-shadow:none${I}}
${DISCUSSION_BUTTON}:hover:not(:disabled,[aria-disabled="true"]) ${INSTUI_BUTTON_CONTENT}{background-color:var(--bk-accent-soft)${I}}
#grades_summary :is(.toggle_comments_link,.toggle_score_details_link,.toggle_rubric_assessments_link) i,a.score_details_link i{color:inherit${I}}
#grades_summary :is(th,td){background-color:transparent${I}}
#grades_summary :is(.score_details_table,.comments_details,.rubric_assessments,.rubric_container,.rubric_table),
#grades_summary .score_details_table :is(th,td),[class*="-options__list"],select option{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
#grades_summary .context{color:var(--bk-muted)${I}}`,
};

const NON_CANVAS_CSS: Record<Exclude<Platform, 'canvas'>, string> = {
  brightspace: `
:root{--d2l-color-sylvite:var(--bk-page-bg);--d2l-color-regolith:var(--bk-surface-2);--d2l-color-gypsum:var(--bk-surface-2);
--d2l-color-mica:var(--bk-border);--d2l-color-corundum:var(--bk-border);--d2l-color-chromite:var(--bk-muted);
--d2l-color-galena:var(--bk-muted);--d2l-color-tungsten:var(--bk-muted);--d2l-color-ferrite:var(--bk-text);
--d2l-color-celestine:var(--bk-accent);--d2l-color-celestine-minus-1:var(--bk-accent);--d2l-color-white:var(--bk-surface)}
html,body,.d2l-page-bg,.d2l-body,.d2l-page-main,.d2l-max-width,.d2l-homepage,.d2l-navigation-s-main-wrapper,
d2l-navigation,.d2l-navigation-s,.d2l-navigation-s-header,.d2l-page-collapsepane-container{background-color:var(--bk-page-bg)${I};color:var(--bk-text)${I}}
.d2l-widget,.d2l-widget-content,.d2l-widget-header,.d2l-box,.d2l-tile,.d2l-datalist-item,.d2l-table,.d2l-table th,.d2l-table td,
.d2l-grid-row,.d2l-le-TOC,.d2l-htmlblock,.d2l-collapsepane,.d2l-twopanelselector-wrapper{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
.d2l-body ${PLAIN_LINK},.d2l-link{color:var(--bk-accent)${I}}
.d2l-body input,.d2l-body textarea,.d2l-body select{background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I}}`,

  blackboard: `
html,body,#site-wrap,#main-content,.main-content,#globalNavPageContentArea,#contentPanel,#content,.base-courses-container,
.js-base-courses-list,.base-navigation,.side-menu,.navigation-content,#globalNavPageNavArea,.global-nav-bar-wrap,
.locationPane,#navigationPane,.panel-content,.bb-offcanvas-panel{background-color:var(--bk-page-bg)${I};color:var(--bk-text)${I}}
.course-element-card,.default-course-card,.element-card,.contentBox,.portlet,.portletBlock,.edit_controls,.vtbegenerated,
.liItem,.details,.activity-stream-item,.stream-item,.panel-header,.panel-footer,.element-details,.bb-card,.makeStyles-card,
table,th,td{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
${PLAIN_LINK},.course-title{color:var(--bk-accent)${I}}
input,textarea,select{background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
h1,h2,h3,h4,p,li,span.label{color:var(--bk-text)}`,

  moodle: `
:root{--bs-body-bg:var(--bk-page-bg);--bs-body-color:var(--bk-text);--bs-border-color:var(--bk-border);--bs-link-color:var(--bk-accent);
--bs-link-hover-color:var(--bk-accent);--bs-secondary-color:var(--bk-muted);--bs-tertiary-bg:var(--bk-surface-2);
--bs-secondary-bg:var(--bk-surface-2);--bs-emphasis-color:var(--bk-text);--bs-primary:var(--bk-accent);--bs-card-bg:var(--bk-card-bg)}
html,body,#page,#page-wrapper,#topofscroll,.main-inner,#page-content,#region-main-box,.drawer,.navbar,#page-footer,
.secondary-navigation,.moremenu,.bg-light,.drawercontent{background-color:var(--bk-page-bg)${I};color:var(--bk-text)${I}}
.card,.list-group-item,.dropdown-menu,.modal-content,.block,.bg-white,.course-content .section,.activity-item,.dashboard-card,
.coursebox,.table,.table td,.table th,#region-main,.course-info-container,.event,.timeline-event-list-item,
[data-region="event-list-item"],.generaltable,.generaltable td,.generaltable th,.secondary-navigation .nav-tabs .nav-link.active{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
${PLAIN_LINK},.multiline{color:var(--bk-accent)${I}}
.text-muted,.dimmed_text,.small.text-muted{color:var(--bk-muted)${I}}
.form-control,.custom-select,.form-select,input,textarea,select{background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}`,

  classroom: `
html,body,c-wiz,[role="main"],[role="navigation"],[role="banner"],header,nav{background-color:var(--bk-page-bg)${I};color:var(--bk-text)${I}}
c-wiz h1,c-wiz h2,c-wiz h3,c-wiz span,c-wiz div,c-wiz p,c-wiz li{color:var(--bk-text)}
c-wiz ${PLAIN_LINK}{color:var(--bk-accent)}
[role="listitem"],[role="article"],[role="dialog"],[role="menu"],[role="toolbar"],[role="tablist"]{background-color:var(--bk-card-bg)${I};color:var(--bk-text)${I};border-color:var(--bk-border)${I}}
input,textarea{background-color:var(--bk-surface-2)${I};color:var(--bk-text)${I}}`,
};

/** Separate browser-injected surfaces apply only while the matching theme style is present. */
export function buildNonCanvasStylesheet(): string {
  return Object.entries(NON_CANVAS_CSS).map(([platform, rules]) => {
    // Start each nested selector list with & for Chrome 116's nesting parser.
    const scopedRules = rules.replace(/(^|})(\s*)(:root|html(?=,)|(?=[^\s}]))/g, (_, boundary: string, spacing: string, root: string) => {
      const selector = root === 'html' ? '&:is(html)' : root === ':root' ? '&:root' : '& ';
      return boundary + spacing + selector;
    });
    return `:where(html:has(#bookie-theme[data-bk-lms="${platform}"])){${scopedRules}}`;
  }).join('\n');
}

/** Opt-in layout changes (Canvas only). Independent of colors, so they also work with
 * LMS theming turned off. */
export interface PolishFlags {
  modernCards: boolean;
  hideNativeTodo: boolean;
  compactNav: boolean;
  gridColumns?: GridColumns;
  cardDensity?: CardDensity;
  cardColorMode?: CardColorMode;
  hideCardFooter?: boolean;
  hideUngradedCards?: boolean;
}

const HERO = '.ic-DashboardCard__header_hero';
/** The element whose children are the cards. Newer Canvas nests a container inside the box. */
const CARD_GRID = '.ic-DashboardCard__box__container,.ic-DashboardCard__box:not(:has(.ic-DashboardCard__box__container))';
const DENSITY = {
  compact: { hero: 72, gap: 12, pad: '8px 12px' },
  comfortable: { hero: 0, gap: 20, pad: '' },
  spacious: { hero: 184, gap: 32, pad: '18px 20px' },
};

/** Columns, density, clutter and card color on the dashboard. Defaults emit nothing. */
function layoutCss(f: PolishFlags, themed: boolean): string {
  const cols = f.gridColumns ?? 'auto';
  const d = DENSITY[f.cardDensity ?? 'comfortable'];
  const mode = themed ? f.cardColorMode : 'accent';
  let css = '';
  if (d.hero) {
    css += `
${HERO},.ic-DashboardCard__header_image{height:${d.hero}px${I}}
.ic-DashboardCard__header_content{padding:${d.pad}${I}}`;
    if (cols === 'auto') css += `.ic-DashboardCard{margin:0 ${d.gap}px ${d.gap}px 0${I}}`;
  }
  if (cols !== 'auto') {
    css += `
.ic-DashboardCard__box,.ic-DashboardCard__box__container{width:auto${I};max-width:none${I};margin-inline:0${I}}
${CARD_GRID}{display:grid${I};grid-template-columns:repeat(${cols},minmax(0,1fr));gap:${d.gap}px}
.ic-DashboardCard{width:auto${I};min-width:0;margin:0${I}}
:is(${CARD_GRID})>:has(>.ic-DashboardCard[data-bk-shell]){display:none${I}}`;
    if (cols > 2) css += `@media (max-width:1000px){${CARD_GRID}{grid-template-columns:repeat(2,minmax(0,1fr))}}`;
  }
  if (f.hideCardFooter) css += '.ic-DashboardCard__action-container,.ic-DashboardCard__header-term{display:none!important}';
  if (f.hideUngradedCards) css += '.ic-DashboardCard[data-bk-shell]{display:none!important}';
  if (mode === 'tinted' || mode === 'minimal') {
    const fill = mode === 'tinted' ? 'color-mix(in srgb,var(--bk-course,var(--bk-accent)) 24%,var(--bk-surface))' : 'var(--bk-surface-2)';
    css += `
${HERO}{background:${fill}${I}}
.ic-DashboardCard__header_image ${HERO}{opacity:0${I}}`;
    if (mode === 'tinted') css += `${HERO}{box-shadow:inset 0 4px 0 var(--bk-course,var(--bk-accent))}`;
  }
  return css;
}

const DASHBOARD = 'body:has(#DashboardCard_Container,#dashboard-planner,#dashboard-activity)';

export function buildPolishCss(platform: Platform, flags: PolishFlags, themed: boolean): string {
  if (platform !== 'canvas') return '';
  let css = '';
  // The course color slot each card was tagged with (see card-badges.ts).
  if (themed && (flags.modernCards || flags.cardColorMode === 'tinted'))
    css += COURSE_SLOTS.map((s, i) => `.ic-DashboardCard[data-bk-slot="${i}"]{--bk-course:${s.dot}}`).join('');
  if (flags.modernCards) {
    css += `
.ic-DashboardCard{border-radius:12px${I};border:1px solid var(--bk-border,#D7DCE1)${I};box-shadow:none${I};overflow:hidden;transition:transform .16s cubic-bezier(.25,0,.3,1),box-shadow .16s}
.ic-DashboardCard:hover{transform:translateY(-2px);box-shadow:0 12px 24px -14px rgba(11,22,51,.45)${I}}
.ic-DashboardCard__header_content{padding:12px 16px${I}}
.ic-DashboardCard__header-title{font-size:15px${I};line-height:1.35${I};font-weight:600}
.ic-DashboardCard__header-subtitle,.ic-DashboardCard__header-term{font-size:12px;line-height:1.5}
.context_module{border-radius:12px;margin-bottom:16px${I}}
.context_module>.ig-header{border-radius:11px 11px 0 0;padding-block:4px}
.ig-list .ig-row{min-height:44px;padding-block:6px}
#grades_summary :is(th,td){padding-block:12px}
.discussion-entry .entry-content,.discussion-topic .entry-content{padding-block:12px}
@media (prefers-reduced-motion:reduce){.ic-DashboardCard{transition:none}.ic-DashboardCard:hover{transform:none}}`;
    if (themed) {
      // The course dot: the same color this course has in Bookie's lists and planner.
      css += `
.ic-DashboardCard[data-bk-slot] .ic-DashboardCard__header-title::before{content:"";display:inline-block;width:7px;height:7px;margin-inline-end:7px;vertical-align:middle;border-radius:50%;background:var(--bk-course)}`;
    }
  }
  if (flags.hideNativeTodo) {
    // The whole column only on the dashboard. On the Grades page #right-side holds the grade
    // total, so elsewhere just the to-do and coming-up lists go.
    css += `
#right-side :is(.Sidebar__TodoListContainer,.todo-list-header,ul.to-do-list,.ToDoSidebarItems,.coming_up){display:none${I}}
${DASHBOARD} #right-side-wrapper{display:none${I}}
${DASHBOARD} #main{margin-right:0${I}}
${DASHBOARD} #not_right_side{width:100%${I}}
${DASHBOARD} :is(.ic-DashboardCard__box,.ic-DashboardCard__box__container){width:auto${I};max-width:none${I}}`;
  }
  if (flags.compactNav) {
    // Spacing only: the nav keeps its width, so Canvas's own page offsets stay correct.
    css += `
.ic-app-header__logomark-container{height:56px${I}}
.ic-app-header__menu-list-link{padding-block:6px${I};min-height:0${I}}
.ic-app-header__menu-list-link .menu-item__text{font-size:11px${I};line-height:1.3;margin-top:2px}
.ic-app-header__menu-list-link .ic-icon-svg{width:22px${I};height:22px${I}}`;
  }
  // Last, so the density picked here beats the modern-card spacing above.
  return css + layoutCss(flags, themed);
}

export interface LmsCssOptions {
  /** Resolved background image URL (https: or data:), already validated. */
  backgroundUrl?: string | null;
  polish?: PolishFlags;
}

/** The complete rules for an LMS theme, including its packaged surfaces. */
export function buildLmsCss(theme: Theme, platform: Platform, opts: LmsCssOptions = {}): string {
  return lmsThemeCss(theme, platform, opts, platform === 'canvas' ? PLATFORM_CSS.canvas : NON_CANVAS_CSS[platform]);
}

export function buildLmsPageCss(theme: Theme, platform: Platform, opts: LmsCssOptions): string {
  return lmsThemeCss(theme, platform, opts, platform === 'canvas' ? PLATFORM_CSS.canvas : '');
}

function lmsThemeCss(theme: Theme, platform: Platform, opts: LmsCssOptions, platformCss: string): string {
  const vars = themeVars(theme);
  if (platform === 'canvas') vars['--bk-calendar-theme'] = 'on';
  const bg = theme.background;
  const hasImage = !!(bg && opts.backgroundUrl);
  const art = !hasImage && theme.art;
  const layered = hasImage || !!art;
  // Canvas shows wallpaper through the outer layout. Its reading surfaces are solid.
  const pageBg = layered ? 'transparent' : 'var(--bk-bg)';
  const cardBg = layered && platform !== 'canvas'
    ? `color-mix(in srgb, var(--bk-surface) 94%, transparent)`
    : 'var(--bk-surface)';
  let css = `:root{${varsToCss(vars)}--bk-page-bg:${pageBg};--bk-card-bg:${cardBg};color-scheme:${theme.mode}}`;
  css += `html{background-color:var(--bk-bg)${I}}`;
  css += `::selection{background:color-mix(in srgb,var(--bk-accent) 30%,transparent)}`;
  css += `:focus-visible{outline-color:var(--bk-accent)}`;
  if (theme.font !== 'system') {
    css += `html body{font-family:var(--bk-font)${I}}button,input,select,textarea{font-family:inherit}`;
  }
  css += platformCss;
  if (platform === 'canvas' && theme.mode === 'dark') css += DARK_BUTTONS;
  const rich = RICH_CONTENT[platform];
  if (rich) css += richContentCss(rich, theme.mode);
  if (opts.polish) css += buildPolishCss(platform, opts.polish, true);
  if (art) {
    css += `html body::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:${artUrl(art, globalThis.innerWidth || 1440, globalThis.innerHeight || 900, 0, platform === 'canvas' ? art.colors : pageArtColors(art, theme.colors.bg))} center/cover}`;
  }
  if (layered && platform === 'canvas') {
    css += `
#DashboardCard_Container,:is(#content,.ic-Layout-contentMain):has(#DashboardCard_Container){background-color:transparent${I}}
.ic-Layout-contentMain:not(:has(#DashboardCard_Container)){border:1px solid color-mix(in srgb,var(--bk-text) 14%,transparent);border-radius:18px;margin:14px${I}}`;
  }
  if (hasImage && bg) {
    const url = opts.backgroundUrl!.replace(/["\\\n]/g, '');
    css += `html body::before{content:"";position:fixed;inset:-${bg.blur * 2}px;z-index:-2;pointer-events:none;
background:url("${url}") center/cover no-repeat;filter:brightness(${bg.brightness}%) blur(${bg.blur}px)}
html body::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;
background:color-mix(in srgb,var(--bk-bg) ${bg.dim}%,transparent)}`;
  }
  return css;
}
