import { ICONS, svgIcon, type InjectedIconName as IconName } from './icons';
export type { IconName };

type Child = Node | string | number | false | null | undefined | Child[];
type Props = {
  class?: string | false | null;
  style?: string;
  /** Trusted markup only (icons, sanitized Markdown). */
  html?: string;
  dataset?: Record<string, string>;
  [key: `on${string}`]: ((e: never) => void) | undefined;
} & Record<string, unknown>;

/** Tiny hyperscript for vanilla injected UI. Strings become text nodes (never HTML). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = String(v);
      else if (k === 'style') el.setAttribute('style', String(v));
      else if (k === 'html') el.innerHTML = String(v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k in el && typeof v !== 'string') (el as unknown as Record<string, unknown>)[k] = v;
      else el.setAttribute(k, v === true ? '' : String(v));
    }
  }
  append(el, children);
  return el;
}

function append(el: Node, children: Child[]) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.appendChild(typeof c === 'object' ? c : document.createTextNode(String(c)));
  }
}

export function icon(name: IconName, size = 16, label?: string): HTMLSpanElement {
  const s = document.createElement('span');
  s.className = 'bk-i';
  s.innerHTML = svgIcon(ICONS[name], size, label);
  return s;
}

/** A course in a list: its color as a dot, then a muted short code. */
export function courseTag(style: string, label: string, title?: string): HTMLSpanElement {
  return h('span', { class: 'course-tag', style, title }, h('span', { class: 'bk-dot' }), h('span', { class: 'ellipsis' }, label));
}

/** Replace an element's children. */
export function mount(target: Element | ShadowRoot, ...children: Child[]): void {
  target.replaceChildren();
  append(target, children);
}

/** Icon button with an accessible name. */
export function iconButton(name: IconName, label: string, onClick: (e: MouseEvent) => void, cls = 'btn btn-ghost btn-icon'): HTMLButtonElement {
  return h('button', { class: cls, type: 'button', 'aria-label': label, title: label, onclick: onClick }, icon(name));
}

/** An iOS-style switch row. The label text toggles it too. */
export function switchRow(label: string, on: boolean, set: (v: boolean) => void, hint?: string): { el: HTMLElement; update(v: boolean): void } {
  let value = on;
  const sw = h('button', { type: 'button', role: 'switch', class: 'sw', 'aria-checked': String(on), 'aria-label': label, onclick: () => set(!value) });
  const el = h('label', { class: 'sw-row' }, h('span', { class: 'grow' }, label, hint ? h('span', { class: 'sw-hint' }, hint) : null), sw);
  return { el, update: (v) => { value = v; sw.setAttribute('aria-checked', String(v)); } };
}

/** A segmented control whose thumb slides to the chosen option. */
export function segmented<V extends string | number>(label: string, options: readonly (readonly [V, string, IconName?])[], pick: (v: V) => void, cls = 'seg-mini'): { el: HTMLElement; update(v: V): void } {
  const buttons = options.map(([v, text, ic]) => h('button', { type: 'button', 'aria-pressed': 'false', 'aria-label': `${label}: ${text}`, onclick: () => pick(v) }, ic ? icon(ic, 15) : null, text));
  const el = h('div', { class: cls, role: 'group', 'aria-label': label, style: `--n:${options.length}` }, buttons);
  return {
    el,
    update(v) {
      const i = options.findIndex(([x]) => x === v);
      el.style.setProperty('--i', String(Math.max(0, i)));
      el.toggleAttribute('data-none', i < 0);
      buttons.forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
    },
  };
}

/** Motion helper: plays a Web Animation unless the user turned motion off. */
export function motion(el: Element, frames: Keyframe[], opts: KeyframeAnimationOptions): void {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || el.closest?.('[data-motion="none"]')) return;
  el.animate(frames, opts);
}
export const SPRING = 'cubic-bezier(.2,1.25,.35,1)';
export const OUT = 'cubic-bezier(.2,.9,.25,1)';

/** Progress ring (SVG), in the highlight that marks today.
 * `from` is the ratio it last showed: the arc sweeps from there. `celebrate` adds a one-off sparkle. */
export function ring(ratio: number, size = 44, stroke = 5, label = '', from?: number, celebrate = false): HTMLSpanElement {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = (v: number) => (c * (1 - Math.max(0, Math.min(1, v)))).toFixed(2);
  const anim = from !== undefined && from !== ratio ? ` class="bk-ring-anim" style="--from:${offset(from)}"` : '';
  const mid = size / 2;
  const s = document.createElement('span');
  s.className = 'bk-ring';
  s.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label.replace(/"/g, '')}"><circle cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke="var(--bk-border)" stroke-width="${stroke}"/><circle${anim} cx="${mid}" cy="${mid}" r="${r}" fill="none" stroke="var(--bk-highlight)" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset(ratio)}" transform="rotate(-90 ${mid} ${mid})"/></svg>`;
  if (celebrate) s.insertAdjacentHTML('beforeend', `<span class="bk-sparkle" aria-hidden="true">${'<i></i>'.repeat(6)}</span>`);
  return s;
}
