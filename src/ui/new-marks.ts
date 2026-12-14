import type { ClassItem } from '../core/storage';
import { idsForPath } from '../features/news/whats-new';

const TAG = 'bookie-new';
const CSS = `:host{all:initial}span{display:inline-block;margin-inline-start:6px;padding:2px 7px;border-radius:9999px;vertical-align:1px;
background:var(--bk-accent);color:var(--bk-accent-text);font:700 10.5px/1.25 var(--bk-font);letter-spacing:.02em}`;
const marks = new Set<HTMLElement>();

/** Puts a small "New" tag after every link on the page that points at something new in this
 * class. Lives in a closed shadow root; `clearNewMarks` takes every tag away again. */
export function markNewLinks(root: ParentNode, origin: string, items: ClassItem[], fresh: Set<string>, tokens: string): void {
  clearNewMarks();
  if (!fresh.size) return;
  const scope = root.querySelector('#content') ?? root;
  for (const a of scope.querySelectorAll<HTMLAnchorElement>('a[href*="/courses/"]')) {
    if (!a.textContent?.trim() || a.closest(TAG)) continue;
    if (!idsForPath(items, a.href, origin).some((id) => fresh.has(id))) continue;
    const host = document.createElement(TAG);
    host.setAttribute('role', 'img');
    host.setAttribute('aria-label', 'New');
    host.style.cssText = 'all:initial;display:inline;pointer-events:none';
    const sr = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = tokens + CSS;
    sr.append(style, Object.assign(document.createElement('span'), { textContent: 'New' }));
    a.after(host);
    marks.add(host);
  }
}

export function clearNewMarks(): void {
  for (const m of marks) m.remove();
  marks.clear();
}
