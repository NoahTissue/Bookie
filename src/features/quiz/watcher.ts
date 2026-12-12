import type { Platform } from '../../core/types';
import { addsQuizDom, shouldSuspend } from './safe-mode';

export interface SafeModeWatcherOptions {
  doc: Document;
  platform: Platform;
  href: () => string;
  /** State already applied by the caller. */
  initial: boolean;
  onChange: (suspended: boolean) => void;
  /** Runs after each settled batch of page changes (course cards may have re-rendered). */
  onSettled?: () => void;
  delay?: number;
}

export interface SafeModeWatcher {
  readonly suspended: boolean;
  /** Re-check the current page now; returns whether Safe Mode is on. */
  check(): boolean;
  /** The page is about to navigate to `url` (which may not have committed yet). */
  navigate(url: string | URL): void;
  destroy(): void;
}

const isOurs = (n: Node) => n.nodeName === 'BOOKIE-UI' || n.nodeName === 'BOOKIE-BADGE' || (n as Element).id === 'bookie-theme';

/**
 * Keeps Quiz Safe Mode current as a page changes. Entering is immediate: exam content
 * suspends Bookie in the same microtask that inserts it. Leaving (and everything else) is
 * batched, with a throttle rather than a debounce so a busy page can't postpone it forever.
 */
export function createSafeModeWatcher(opts: SafeModeWatcherOptions): SafeModeWatcher {
  let suspended = opts.initial;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const set = (v: boolean) => {
    if (v === suspended) return;
    suspended = v;
    opts.onChange(v);
  };
  const check = () => {
    set(shouldSuspend(opts.href(), opts.platform, opts.doc));
    return suspended;
  };
  const settleSoon = () => {
    timer ??= setTimeout(() => {
      timer = undefined;
      check();
      opts.onSettled?.();
    }, opts.delay ?? 300);
  };

  const mo = new MutationObserver((records) => {
    const foreign = records.filter(
      (r) => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some((n) => !isOurs(n)),
    );
    if (!foreign.length) return;
    if (!suspended && addsQuizDom(foreign)) set(true);
    settleSoon();
  });
  // <html>, not <body>: some SPAs replace the whole body on navigation.
  mo.observe(opts.doc.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['src', 'action'] });

  return {
    get suspended() {
      return suspended;
    },
    check,
    navigate(url) {
      // Entering is judged on the destination. Leaving waits until the address has really
      // changed: the exam is still on screen while a navigation is pending.
      if (shouldSuspend(url, opts.platform)) set(true);
      settleSoon();
    },
    destroy() {
      mo.disconnect();
      clearTimeout(timer);
      timer = undefined;
    },
  };
}
