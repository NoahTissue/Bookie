---
version: 2.0
name: Bookie-Quiet
direction: Things 3 (to-do calm and tactility) + Notion Calendar (neutral chrome, time blocks)

colors:
  light:                      # theme "Paper" (id notion-vivid)
    bg: "#F3F3F1"             # --bk-bg, warm off-white
    surface: "#FFFFFF"        # --bk-surface, paper
    surface-2: "#EFF0F3"      # --bk-surface-2, hover and inset wells
    border: "#C3C8D1"         # --bk-border, hairline
    text: "#151820"
    muted: "#505763"
    accent: "#2563EB"         # Things blue
    accent-text: "#FFFFFF"
    highlight: "#F2B200"      # Today ring only
    danger: "#C4262E"
    success: "#15803D"
  dark:                       # theme "Charcoal" (id notion-night)
    bg: "#151412"             # warm charcoal, never pure black or blue-gray
    surface: "#211F1D"
    surface-2: "#2C2925"      # elevated and hover
    border: "#4B4540"
    text: "#F5F2EE"
    muted: "#C2BCB3"
    accent: "#72A4FF"
    accent-text: "#0C1526"
    highlight: "#F0BE45"
    danger: "#FF8A84"
    success: "#63CF8E"
  calendar-pair:              # "Calendar" / "Calendar Night": the coral-orange accent option
    light-accent: "#C2410C"
    dark-accent: "#FF8F5E"

typography:
  font-sans: "system-ui, -apple-system, 'Segoe UI Variable', 'Segoe UI', Roboto, sans-serif"
  scale-px: [11, 12, 13, 14, 16, 20, 28]
  weights: { body: 400, ui: 500, heading: 600 }

rounded:
  control: 8px                # buttons, inputs, quick add
  check: 6px
  block: 6px                  # planner time blocks
  card: 12px
  modal: 16px
  full: 9999px                # launcher, badges, today's date

spacing-px: { s1: 4, s2: 8, s3: 12, s4: 16, s5: 24, s6: 32 }
---

# Bookie Design System

Bookie sits beside coursework for hours, often at 2 AM. It should be **calm, fast and tactile**.
The task title and its due date are the content; everything else recedes.

## 1. Principles

- **Quiet neutral chrome.** White over warm off-white, hairline dividers, deep ink. Dark mode is
  warm charcoal, soft but high contrast.
- **One accent, few jobs.** `--bk-accent` is for primary buttons, the active tab, focus rings,
  links, today's indicator and a checked box. Nothing decorative uses it.
- **Colored icons, quiet backgrounds.** Each feature has one icon hue (below). The hue goes on
  the glyph only, never on a fill, a label or a border.
- **No vertical color bars.** No left or right stripes on rows, cards, quotes or headers, in our
  UI or on LMS pages. A test enforces this.
- **A course is a dot.** A 7px dot in the course color plus a muted short code
  (`● PHY2048`), inline with the due date. No tinted tag chips.
- **Hairlines over boxes.** Lists are rows divided by 1px lines. Cards are for things that are
  genuinely separate (focus timer, GPA summary, what-if category).
- **No slop.** No banner fills, gradients on chrome, dot-grid backgrounds, emoji or badge piles.

## 2. Tokens

Components read `--bk-*` custom properties (on `:host` for Shadow DOM, `:root` for extension
pages). Never hard-code a color in a component.

| Variable | Role |
|---|---|
| `--bk-bg` | Page and LMS background |
| `--bk-surface` | Drawer, popup, cards, popovers |
| `--bk-surface-2` | Hover, inset wells, active nav item |
| `--bk-border` | 1px dividers, progress-ring track |
| `--bk-text` / `--bk-muted` | Primary and secondary ink |
| `--bk-accent` / `--bk-accent-text` | The accent and what sits on it |
| `--bk-highlight` | Today's progress ring. Subtle: never a fill behind text |
| `--bk-danger` / `--bk-success` | Overdue and destructive / on-track |

Extension pages map these onto Basecoat's names (`basecoatVars()` in
`features/themes/css.ts`; the first-paint copy is in `pages/styles.css`).

### Feature icon hues

Mid tones, so one value works on light and dark. Set `data-f="<feature>"` on the control; the
values live in `features/themes/hues.ts` (repeated in `pages/styles.css`, kept in step by a test).

| Feature | Hue |
|---|---|
| `today` (To-do, planner) | blue `#2F7BF6` |
| `grades` | emerald `#059669` |
| `focus` | coral-orange `#EA580C` |
| `notes` | violet `#8B5CF6` |
| `themes` | magenta `#D6409F` |
| `streak` (and light/dark) | gold `#B7791F` |

### Pantone color grid

Themes with a `pantone-` id. Each carries five `cardGradients`, shown as a five-color grid in the
pickers. They are approximations for screen use and meet the same contrast rules as every theme.

### Course colors

Eight slots (`features/themes/course-colors.ts`), assigned from the course key or picked by the
user: Indigo, Sky, Mint, Peach, Rose, Yellow, Teal, Violet. Each has a `dot` color, and a
`bg`/`ink` pair used only for planner time blocks.

### Contrast

`tests/themes.test.ts` holds every built-in theme to WCAG AA: `text` and `muted` 4.5:1 on all
three surfaces, `accentText` 4.5:1 on `accent`, `accent` and `danger` 4.5:1 on surfaces.

## 3. Typography

System stack, no downloaded fonts. Body 14px; meta 12px; section heads 14px/600; panel and page
titles 20px; hero numbers (GPA, timer) 28px and up. Grades, dates, counts and clocks use
tabular numerals. Sentence case.

## 4. Layout and controls

Injected UI is sized in `px` (the LMS owns the root font size).

- Rows 42–44px minimum; body padding 14px; buttons and inputs 38px (small 32px).
- Drawer: a floating 404px sheet, 10px from the window edges, 22px radius; popup 420 × 560px;
  reading pages 960px, week planner 1280px.
- **Checkbox:** 20px circle. Presses in on click, springs when ticked, fills with accent.
- **Tabs and segmented controls:** a raised surface thumb springs to the selected option.
  Sidebar and popup tabs stack a feature-hued icon over the label.
- **Order:** Themes first, then class work (To-do, Grades), then More. More holds the extras
  (focus timer, notes, planner, GPA, breathing, settings) as large borderless tiles with a tinted icon square.
- **Switches:** iOS-style, accent when on, inside grouped lists (surface, 16px radius, hairlines).
- **Quick add:** a borderless `+ New To-Do…` row that gets a focus ring when active. Extra
  fields (date, course) appear only once you type.
- **Progress ring:** 4px stroke, highlight on a hairline track.
- **Row actions** appear on hover or focus, and always on touch.

## 5. To-do sections

The sidebar and agenda list **Overdue** (collapsible), **Today**, **Upcoming** grouped under day
headers, and a **Logbook** of finished work (closed by default). The popup shows the first three
and only the next few upcoming items. `taskSections()` decides the split: each task is in exactly
one section, and work finished today stays under Today.

## 6. Week planner

Time blocks are flat tonal pills in the course's `bg`/`ink` (neutral without a course).
Today's date sits in an accent circle, and an accent **now** line with the time is drawn above
the first block that hasn't started.

## 7. LMS pages (Canvas)

- Map onto the LMS's own variables first, then stable layout classes.
- Dark mode must cover the breadcrumb bar, the active global-nav item (`surface-2` + accent, not
  white), comment and score-detail icon buttons, header buttons, `<select>` and its options.
- Modern cards: 12px radius, hairline border, a course dot before the title. Course photos are
  never tinted.
- "Hide Canvas's To Do list" removes the right column on the dashboard only, so grade totals
  stay elsewhere.

### Dashboard layout

Opt-in, and every default leaves Canvas as it is: columns (auto/2/3/4), density
(compact/cozy/roomy), card color (rich/tinted/minimal), hide term and card icons, hide ungraded
shells. They are set from the popup's Themes → Layout, the settings page, or the palette button
in the sidebar header. Card color only applies while Bookie themes the LMS. The tinted style's
top edge is horizontal; vertical color bars are still banned.

## 8. Motion and performance

CSS first, Web Animations for direction-aware moves (`motion()` in `ui/h.ts`). Springs use
`--bk-spring` (a `linear()` curve) and exits `--bk-out`. The drawer springs in from the right,
tab and segmented thumbs slide, buttons and tiles press to ~0.94, theme tiles lift 2px on hover, press to 0.95 and settle with a short, small spring, and the check pops in, Peek scales
up from 0.94. Settings → Appearance offers Slide, Pop, and Off; Off also stops the drawer and tab
slides. Motion stops under `prefers-reduced-motion`. Budgets: under 192 KB gzipped in total, under
72 KB for the content script (`npm run size`).

## 9. Don't

- Don't add a second accent, a stripe, or a filled banner. Icon hues are not accents.
- Don't let a course color carry meaning on its own: the code or name is always beside it.
- Don't render anything while Quiz Safe Mode is active.
