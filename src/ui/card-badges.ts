import { artUrl } from '../features/themes/art';
import type { LmsAdapter } from '../adapters/types';
import type { Course } from '../core/types';
import type { Settings } from '../core/storage';
import { round } from '../core/util';
import { letterFor } from '../features/grades/gpa';
import { COURSE_SLOTS, courseSlot } from '../features/themes/course-colors';
import type { ThemeEngine } from '../features/themes/engine';

const HOST_TAG = 'bookie-badge';
const BADGE_CSS = `:host{all:initial}.card-badge{zoom:1.2;display:inline-flex;align-items:center;gap:4px;height:24px;padding:0 9px;border-radius:9999px;
background:var(--bk-surface);color:var(--bk-text);border:0;font:600 13px/1 var(--bk-font);
font-variant-numeric:tabular-nums;box-shadow:0 2px 6px -2px rgba(11,22,51,.25)}.letter{color:var(--bk-accent)}
.new{display:inline-flex;align-items:center;gap:4px;margin-inline-start:4px;padding-inline-start:8px;border-inline-start:1px solid var(--bk-border);color:var(--bk-accent)}
.new:only-child{margin:0;padding:0;border:0}.new::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--bk-accent)}`;

interface Badge extends HTMLElement {
  _tokens: HTMLStyleElement;
  _badge: HTMLSpanElement;
}
type Declaration = [value: string, priority: string];

// Every change to the LMS's own elements is remembered here so it can be undone exactly.
// A list (not a DOM query) because cards can live inside shadow roots (Brightspace).
const touched = new Set<HTMLElement>();
const originalName = new WeakMap<HTMLElement, { text: string; title: string | null }>();
const originalPaint = new WeakMap<HTMLElement, { color: Declaration; image: Declaration }>();
const positioned = new WeakSet<HTMLElement>();

const read = (el: HTMLElement, prop: string): Declaration => [el.style.getPropertyValue(prop), el.style.getPropertyPriority(prop)];

function restoreName(el: HTMLElement): void {
  const o = originalName.get(el);
  if (!o) return;
  el.textContent = o.text;
  if (o.title === null) el.removeAttribute('title');
  else el.title = o.title;
  originalName.delete(el);
}

/** Puts back the LMS's own colors; removing the `background` shorthand would erase them. */
function restorePaint(el: HTMLElement): void {
  const o = originalPaint.get(el);
  if (!o) return;
  for (const [prop, [value, priority]] of [['background-color', o.color], ['background-image', o.image]] as const) {
    if (value) el.style.setProperty(prop, value, priority);
    else el.style.removeProperty(prop);
  }
  originalPaint.delete(el);
}

function paint(el: HTMLElement, slot: string | null, gradient: string | null): void {
  if (!slot && !gradient) return restorePaint(el);
  if (!originalPaint.has(el)) originalPaint.set(el, { color: read(el, 'background-color'), image: read(el, 'background-image') });
  touched.add(el);
  if (slot) el.style.setProperty('background-color', slot, 'important');
  el.style.setProperty('background-image', gradient ?? 'none', 'important');
}

function createBadge(anchor: HTMLElement): Badge {
  const host = document.createElement(HOST_TAG) as Badge;
  // Top left: LMS cards keep their options menu in the top right corner.
  host.style.cssText = 'all:initial;position:absolute;top:8px;left:8px;z-index:2;pointer-events:none';
  const sr = host.attachShadow({ mode: 'closed' });
  const base = document.createElement('style');
  base.textContent = BADGE_CSS;
  host._tokens = document.createElement('style');
  host._badge = document.createElement('span');
  host._badge.className = 'card-badge';
  sr.append(base, host._tokens, host._badge);
  if (getComputedStyle(anchor).position === 'static') {
    anchor.style.position = 'relative';
    positioned.add(anchor);
    touched.add(anchor);
  }
  anchor.append(host);
  touched.add(host);
  return host;
}

/**
 * Decorates LMS dashboard course cards: grade badge, nickname, course color. Cosmetic only;
 * everything is reversible by `clearCardDecorations`.
 */
export function decorateCards(
  adapter: LmsAdapter,
  courses: Course[],
  settings: Settings,
  engine: ThemeEngine,
  root: ParentNode = document,
  /** What's New: course key → how many items are new. */
  newCounts: Record<string, number> = {},
): void {
  // Forget elements the LMS has since thrown away.
  for (const el of touched) if (!el.isConnected) touched.delete(el);
  const cards = adapter.findCourseCards?.(root) ?? [];
  if (!cards.length) return;
  const byId = new Map(courses.map((c) => [c.id, c]));
  // Before any class has a grade, "no grade" says nothing about a card.
  const anyGraded = cards.some((ref) => byId.get(ref.courseId)?.scorePercent != null);
  const colorMode = settings.themeLms ? settings.cardColorMode : 'accent';
  cards.forEach((ref, i) => {
    const course = byId.get(ref.courseId);
    const style = course ? settings.courseStyle[course.key] : undefined;

    // Course color slot, read by the theme stylesheet (see buildPolishCss).
    if (course && settings.themeLms && (settings.modernCards || colorMode === 'tinted')) {
      ref.card.dataset.bkSlot = String(courseSlot(course.key, style?.color));
      touched.add(ref.card);
    } else ref.card.removeAttribute('data-bk-slot');

    // Non-academic shells: hidden by the stylesheet (see layoutCss).
    const term = ref.card.querySelector('.ic-DashboardCard__header-term')?.textContent ?? '';
    const shell = settings.hideUngradedCards && (/\bongoing\b/i.test(term) || (anyGraded && !!course && course.scorePercent == null));
    ref.card.toggleAttribute('data-bk-shell', shell);
    if (shell) touched.add(ref.card);

    // Nickname
    if (ref.titleEl) {
      const el = ref.titleEl;
      if (style?.nickname) {
        if (el.textContent !== style.nickname) {
          originalName.set(el, { text: el.textContent ?? '', title: originalName.get(el)?.title ?? el.getAttribute('title') });
          el.textContent = style.nickname;
          el.title = originalName.get(el)!.text;
          touched.add(el);
        }
      } else restoreName(el);
    }

    // Color: the user's pick for this course, else the theme's card gradients (if any).
    // A course photo sits under the hero: tinting or painting it would wash the photo out.
    // Tinted and minimal cards take their fill from the stylesheet, which inline paint would beat.
    if (ref.heroEl && (colorMode !== 'accent' || ref.card.querySelector('.ic-DashboardCard__header_image'))) restorePaint(ref.heroEl);
    else if (ref.heroEl) {
      const slot = style?.color && /^[0-7]$/.test(style.color) ? COURSE_SLOTS[Number(style.color)]!.dot : null;
      const grads = engine.current.theme.cardGradients;
      const grad = !slot && grads?.length && settings.themeLms ? grads[i % grads.length]! : null;
      const art = !slot && settings.themeLms ? engine.current.theme.art : undefined;
      // Each card gets its own composition of the scene.
      paint(ref.heroEl, slot, art ? artUrl(art, ref.heroEl.clientWidth || 260, ref.heroEl.clientHeight || 146, i + 1) : grad ? `linear-gradient(135deg, ${grad[0]}, ${grad[1]})` : null);
    }

    // Grade badge
    let host = ref.badgeAnchor.querySelector<Badge>(`:scope > ${HOST_TAG}`);
    const pct = course?.scorePercent;
    const fresh = course ? (newCounts[course.key] ?? 0) : 0;
    const showGrade = settings.showGradeBadges && pct !== null && pct !== undefined;
    if (!showGrade && !fresh) {
      host?.remove();
      return;
    }
    if (host && !host._badge) {
      host.remove(); // left behind by a previous copy of the content script
      host = null;
    }
    host ??= createBadge(ref.badgeAnchor);
    const tokens = engine.tokenCss();
    if (host._tokens.textContent !== tokens) host._tokens.textContent = tokens;
    const letter = showGrade ? (course?.letter ?? letterFor(pct!) ?? '') : '';
    const label = showGrade ? `${round(pct!, 1).toFixed(1)}%` : '';
    const text = `${label} ${letter} ${fresh}`;
    if (host._badge.dataset.text !== text) {
      host._badge.dataset.text = text;
      const parts: (string | Node)[] = showGrade ? [label, Object.assign(document.createElement('span'), { className: 'letter', textContent: letter })] : [];
      if (fresh) parts.push(Object.assign(document.createElement('span'), { className: 'new', textContent: `${fresh} new` }));
      host._badge.replaceChildren(...parts);
      const said = [showGrade ? `Current grade ${label} ${letter}` : '', fresh ? `${fresh} new since you last looked` : ''].filter(Boolean).join(', ');
      host.setAttribute('aria-label', said);
      host.setAttribute('role', 'img');
    }
  });
}

export function clearCardDecorations(): void {
  for (const el of touched) {
    if (el.localName === HOST_TAG) el.remove();
    restoreName(el);
    restorePaint(el);
    el.removeAttribute('data-bk-slot');
    el.removeAttribute('data-bk-shell');
    if (positioned.has(el)) {
      el.style.removeProperty('position');
      positioned.delete(el);
    }
  }
  touched.clear();
}
