import { classIndexItem } from '../core/storage';
import { idsForPath, markSeen } from '../features/news/whats-new';
import { loadPeek, peekTarget, sanitize, type PeekDoc } from '../features/peek/peek';
import { h, icon, iconButton } from './h';

export const KIND_ICON = { page: 'file-text', assignment: 'clipboard-list', discussion: 'messages-square', file: 'file', quiz: 'circle-help', link: 'link', tool: 'external-link' } as const;
/** One color per kind of class item, for search results. */
export const KIND_TINT = { page: '#2F7BF6', assignment: '#F97316', discussion: '#8B5CF6', file: '#64748B', quiz: '#EC4899', link: '#14B8A6', tool: '#14B8A6' } as const;

export interface PeekUi {
  /** Opens Peek on a Canvas link. False when Peek is off or the link isn't peekable. */
  open(href: string): boolean;
  canPeek(href: string | undefined): boolean;
  destroy(): void;
}

/**
 * Peek: Quick Look for Canvas. Hover a page, assignment, discussion, file or module link for a
 * Peek button, or focus it and press Space. ← and → walk the module, Enter opens the real page.
 * Everything renders in the sidebar's closed shadow root; content is sanitized instructor HTML.
 */
export function createPeek(root: ShadowRoot, host: HTMLElement, origin: string, enabled: () => boolean): PeekUi {
  const cache = new Map<string, Promise<PeekDoc>>();
  const ac = new AbortController();
  const zoom = () => parseFloat(getComputedStyle(host).zoom) || 1;
  const fetchDoc = (href: string) => {
    const t = peekTarget(href, origin)!;
    const key = `${t.kind}:${t.courseId}:${t.id}`;
    let job = cache.get(key);
    if (!job) {
      job = loadPeek(origin, t);
      job.catch(() => cache.delete(key));
      cache.set(key, job);
    }
    return job;
  };
  const canPeek = (href?: string) => !!href && enabled() && !!peekTarget(href, origin);

  // ------------------------------------------------------------------ the sheet
  let overlay: HTMLDivElement | null = null;
  let sheet: HTMLElement;
  let body: HTMLElement;
  let head: HTMLElement;
  let doc: PeekDoc | null = null;
  let shown = '';
  let returnFocus: Element | null = null;

  function build() {
    head = h('header', { class: 'peek-head' });
    body = h('div', { class: 'peek-body' });
    sheet = h('section', { class: 'peek', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Peek', tabindex: -1 }, head, body,
      h('footer', { class: 'peek-foot' },
        h('span', null, h('span', { class: 'kbd' }, '←'), ' ', h('span', { class: 'kbd' }, '→'), ' move'),
        h('span', null, h('span', { class: 'kbd' }, '↵'), ' open'),
        h('span', null, h('span', { class: 'kbd' }, 'space'), ' close')));
    overlay = h('div', { class: 'peek-scrim', onmousedown: (e: MouseEvent) => e.target === overlay && close(), onkeydown: onKey,
      onclick: (e: MouseEvent) => {
        // Links inside peeked content peek too; modifier clicks open normally.
        const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
        if (!a || !body.contains(a) || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
        if (canPeek(a.href)) {
          e.preventDefault();
          void show(a.href, 'next');
        }
      } }, sheet);
  }

  function onKey(e: KeyboardEvent) {
    e.stopPropagation();
    const onControl = (e.target as Element).closest?.('button,a,input');
    if (e.key === 'Escape' || (e.key === ' ' && !onControl)) {
      e.preventDefault();
      close();
    } else if (e.key === 'ArrowLeft' && doc?.prev) {
      e.preventDefault();
      void show(doc.prev, 'prev');
    } else if (e.key === 'ArrowRight' && doc?.next) {
      e.preventDefault();
      void show(doc.next, 'next');
    } else if (e.key === 'Enter' && !onControl && doc) {
      e.preventDefault();
      location.assign(doc.url);
    }
  }

  function open(href: string): boolean {
    if (!canPeek(href)) return false;
    hideHover();
    if (!overlay) build();
    if (!overlay!.isConnected) {
      returnFocus = root.activeElement ?? document.activeElement;
      root.append(overlay!);
      overlay!.dataset.state = 'in';
    }
    void show(href);
    sheet.focus();
    return true;
  }

  /** What's New: peeking at something counts as opening it. */
  async function seen(href: string, d: PeekDoc) {
    const t = peekTarget(href, origin);
    if (!t) return;
    const key = `${origin}|${t.courseId}`;
    const items = (await classIndexItem.getValue())[key]?.items ?? [];
    await markSeen(key, [...new Set([...idsForPath(items, href, origin), ...idsForPath(items, d.url, origin)])]).catch(() => undefined);
  }

  function close() {
    if (!overlay?.isConnected) return;
    overlay.remove();
    shown = '';
    doc = null;
    (returnFocus as HTMLElement | null)?.focus?.();
  }

  async function show(href: string, dir?: 'prev' | 'next') {
    shown = href;
    sheet.dataset.dir = dir ?? '';
    renderHead(null, href);
    body.replaceChildren(h('div', { class: 'peek-skel', 'aria-label': 'Loading' }, h('i'), h('i'), h('i'), h('i')));
    try {
      const d = await fetchDoc(href);
      if (shown !== href) return; // moved on while loading
      doc = d;
      renderHead(d, href);
      renderBody(d);
      void seen(href, d);
      // Warm the neighbors so ← and → are instant.
      for (const n of [d.next, d.prev]) if (n && peekTarget(n, origin)) void fetchDoc(n).catch(() => undefined);
    } catch (e) {
      if (shown !== href) return;
      doc = null;
      body.replaceChildren(h('div', { class: 'empty' }, h('p', null, (e as Error).message.startsWith('GET') ? 'Canvas didn’t share this item. You can still open it.' : (e as Error).message),
        h('a', { class: 'btn btn-primary', href, style: 'margin-top:12px' }, 'Open in Canvas')));
    }
  }

  function renderHead(d: PeekDoc | null, href: string) {
    const nav = (to: string | undefined, dir: 'prev' | 'next') => {
      const b = iconButton(dir === 'prev' ? 'chevron-left' : 'chevron-right', dir === 'prev' ? 'Previous item' : 'Next item', () => to && void show(to, dir));
      b.disabled = !to;
      return b;
    };
    head.replaceChildren(
      h('span', { class: 'peek-kind', 'data-k': d?.kind ?? 'page' }, icon(KIND_ICON[d?.kind ?? 'page'], 18)),
      h('div', { class: 'grow' }, h('h2', { class: 'ellipsis' }, d?.title ?? 'Loading…'),
        d?.meta.length ? h('div', { class: 'peek-meta' }, d.meta.map((m) => h('span', null, m))) : null),
      nav(d?.prev, 'prev'), nav(d?.next, 'next'),
      h('a', { class: 'btn btn-primary btn-sm', href: d?.url ?? href }, 'Open', icon('arrow-up-right', 14)),
      iconButton('x', 'Close Peek', close),
    );
  }

  function renderBody(d: PeekDoc) {
    const parts: Node[] = [];
    if (d.image) parts.push(h('img', { class: 'peek-img', src: d.image, alt: d.title }));
    if (d.kind === 'file' && d.download) {
      parts.push(h('div', { class: 'peek-file' }, icon('file', 40), h('div', { class: 'grow' }, h('strong', null, d.title), h('div', { class: 'muted small' }, d.meta.join(' · '))),
        h('a', { class: 'btn btn-outline', href: d.download }, icon('download'), 'Download')));
    }
    if (d.html !== undefined) {
      const article = h('article', { class: 'md' });
      article.append(sanitize(d.html, origin));
      if (!article.textContent?.trim() && !article.querySelector('img,a')) article.append(h('p', { class: 'muted' }, 'No description.'));
      parts.push(article);
    } else if (d.kind !== 'file') {
      parts.push(h('div', { class: 'empty' }, icon(KIND_ICON[d.kind], 28), h('p', null, d.meta[d.meta.length - 1] ?? ''),
        h('a', { class: 'btn btn-primary', href: d.url, style: 'margin-top:12px' }, 'Open in Canvas')));
    }
    body.replaceChildren(...parts);
    body.scrollTop = 0;
  }

  // ------------------------------------------------------------------ hover pill and Space
  const pill = h('button', { type: 'button', class: 'peek-pill', hidden: true, tabindex: -1, 'aria-hidden': 'true',
    onpointerenter: () => { clearTimeout(hideTimer); if (hoverHref) void fetchDoc(hoverHref).catch(() => undefined); },
    onpointerleave: () => scheduleHide(),
    onclick: () => hoverHref && open(hoverHref) }, icon('eye', 14), 'Peek');
  root.append(pill);
  let hoverHref = '';
  let hideTimer: ReturnType<typeof setTimeout>;
  const hideHover = () => { pill.hidden = true; hoverHref = ''; };
  const scheduleHide = () => { clearTimeout(hideTimer); hideTimer = setTimeout(hideHover, 280); };

  document.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch' || overlay?.isConnected) return;
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || !canPeek(a.href)) return void (hoverHref && (e.target as Element) !== host && scheduleHide());
    clearTimeout(hideTimer);
    if (hoverHref === a.href && !pill.hidden) return;
    hoverHref = a.href;
    const r = a.getBoundingClientRect();
    const z = zoom();
    const room = innerWidth - r.right > 90;
    pill.style.left = `${(room ? r.right + 8 : Math.max(4, r.left - 84)) / z}px`;
    pill.style.top = `${(r.top + r.height / 2) / z - 14}px`;
    pill.hidden = false;
    pill.dataset.pop = String(Date.now());
  }, { passive: true, signal: ac.signal });
  addEventListener('scroll', () => hoverHref && hideHover(), { passive: true, capture: true, signal: ac.signal });

  // Space on a focused link: Quick Look.
  addEventListener('keydown', (e) => {
    if (e.key !== ' ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || overlay?.isConnected) return;
    const a = document.activeElement;
    if (!(a instanceof HTMLAnchorElement) || !canPeek(a.href)) return;
    e.preventDefault();
    e.stopPropagation();
    open(a.href);
  }, { capture: true, signal: ac.signal });

  return {
    open,
    canPeek,
    destroy() {
      ac.abort();
      clearTimeout(hideTimer);
      close();
      pill.remove();
    },
  };
}
