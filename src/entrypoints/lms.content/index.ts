import { ADAPTERS, detectPlatform, platformFromHost } from '../../adapters/detect';
import { BUILTIN_MATCHES, isBuiltInHost } from '../../core/matches';
import {
  classIndexItem,
  completionLogItem,
  customDomainsItem,
  lmsAccessItem,
  lmsTaskStateItem,
  newItemsItem,
  personalTasksItem,
  recordGrades,
  saveSnapshot,
  snapshotsItem,
} from '../../core/storage';
import type { LmsSnapshot, Platform } from '../../core/types';
import { freshIds, idsForPath, markSeen } from '../../features/news/whats-new';
import { shouldSuspend } from '../../features/quiz/safe-mode';
import { createSafeModeWatcher } from '../../features/quiz/watcher';
import { ThemeEngine } from '../../features/themes/engine';
import { loadAllTasks } from '../../features/todo/actions';
import { clearCardDecorations, decorateCards } from '../../ui/card-badges';
import { loadClassIndex } from '../../features/search/class-index';
import { clearNewMarks, markNewLinks } from '../../ui/new-marks';
import { createShell, type Shell } from '../../ui/shell';

const CACHE_TTL = 5 * 60_000;

export default defineContentScript({
  matches: BUILTIN_MATCHES,
  runAt: 'document_start',
  // Top frame only: quiz iframes and LTI tools are never touched.
  allFrames: false,

  async main(ctx) {
    ctx.onInvalidated(lmsAccessItem.watch((allowed) => { if (!allowed) ctx.abort(); }));
    if (!(await lmsAccessItem.getValue()) || ctx.isInvalid) return ctx.abort();
    const url = new URL(location.href);
    const origin = url.origin;

    // 1. Platform: host rules first (sync), then custom domains. On a domain the user
    // added, their explicit choice beats the host-name guess (learn.school.edu may be Canvas).
    let override: Platform | undefined;
    let platform: Platform | null = platformFromHost(url.hostname);
    if (!isBuiltInHost(url.hostname)) {
      const custom = (await customDomainsItem.getValue()).find((d) => d.origin === origin);
      if (!ctx.isValid) return;
      if (custom && custom.platform !== 'auto') platform = override = custom.platform;
      // Registered script for a domain the user has since removed.
      else if (!custom) return;
    }

    // 2. Quiz Safe Mode, before anything renders.
    let suspended = shouldSuspend(url, platform ?? undefined);
    const engine = new ThemeEngine(platform);
    engine.suspend(suspended);
    ctx.onInvalidated(() => engine.stop());
    await engine.start();

    await domReady();
    if (!ctx.isValid) return;
    platform ??= detectPlatform(url, document, override);
    if (!platform) {
      engine.stop();
      return;
    }
    const lms: Platform = platform;
    const adapter = ADAPTERS[lms];
    engine.setPlatform(lms); // may have come from the DOM fingerprint just now
    suspended = shouldSuspend(location.href, lms, document);
    engine.suspend(suspended);
    await engine.refresh(); // move the theme <style> into <head>, now that it exists
    if (!ctx.isValid) return;

    // 3. UI shell. It only exists outside Safe Mode.
    let shell: Shell | null = null;
    const courseIdFromUrl = () => {
      const m = /\/courses\/(\d+)|\/d2l\/home\/(\d+)|[?&]id=(\d+)|\/ultra\/courses\/(_\d+_\d+)|\/c\/([\w-]{6,})/.exec(location.pathname + location.search);
      return m ? (m.slice(1).find(Boolean) ?? null) : null;
    };
    const ensureShell = () => {
      if (shell || suspended) return;
      shell = createShell({ adapter, origin, engine, courseIdFromUrl });
      document.documentElement.append(shell.host);
      void refreshData();
    };

    let snapshot: LmsSnapshot | undefined;
    const refreshData = async () => {
      if (suspended) return;
      const [snaps, tasks, completionLog] = await Promise.all([snapshotsItem.getValue(), loadAllTasks(), completionLogItem.getValue()]);
      snapshot = snaps[origin];
      shell?.setData({ courses: snapshot?.courses ?? [], tasks, completionLog });
      decorate();
    };

    const decorate = () => {
      if (suspended || !snapshot) return;
      try {
        decorateCards(adapter, snapshot.courses, engine.currentSettings, engine, document, newCounts);
      } catch {
        // An unfamiliar school theme must never break the page or the sidebar.
      }
    };

    // What's New (Canvas): Bookie remembers each class's contents and flags what was added since.
    let newCounts: Record<string, number> = {};
    const newsOn = () => lms === 'canvas' && !suspended && engine.currentSettings.whatsNew;
    const refreshNews = async () => {
      if (!newsOn()) {
        newCounts = {};
        clearNewMarks();
        return decorate();
      }
      const id = courseIdFromUrl();
      const key = id ? `${origin}|${id}` : '';
      const index = await classIndexItem.getValue();
      const items = (key && index[key]?.items) || [];
      // Being on an item's page counts as opening it.
      if (key) await markSeen(key, idsForPath(items, location.href, origin));
      const seen = await newItemsItem.getValue();
      if (!ctx.isValid || !newsOn()) return;
      const now = Date.now();
      newCounts = Object.fromEntries(Object.entries(seen).map(([k, s]) => [k, freshIds(s, now).size]));
      if (key) markNewLinks(document, origin, items, freshIds(seen[key], now), engine.tokenCss());
      else clearNewMarks();
      decorate();
    };
    /** Class Search and What's New: re-reads the class you're in, then every other class not read
     * for 2 hours, one at a time while the page is idle, so search reaches all of them. */
    let indexing = false;
    const indexOn = () => lms === 'canvas' && !suspended && (engine.currentSettings.whatsNew || engine.currentSettings.classSearch);
    const indexNews = async () => {
      if (!indexOn() || indexing) return;
      indexing = true;
      try {
        const id = courseIdFromUrl();
        const index = await classIndexItem.getValue();
        const others = (snapshot?.courses ?? []).filter((c) => c.id !== id && (!index[c.key] || Date.now() - index[c.key]!.at > 2 * 3600_000));
        const ids = [...(id ? [id] : []), ...others.slice(0, 12).map((c) => c.id)];
        for (const cid of ids) {
          if (!indexOn() || !ctx.isValid) return;
          await loadClassIndex(origin, cid).catch(() => undefined);
          await new Promise<void>((r) => idle(() => r()));
        }
      } finally {
        indexing = false;
      }
    };

    // 4. Pull fresh LMS data when idle, at most every 5 minutes per origin.
    let inFlight: AbortController | null = null;
    const sync = async () => {
      if (suspended || inFlight || !ctx.isValid) return;
      const ac = (inFlight = new AbortController());
      try {
        const prev = (await snapshotsItem.getValue())[origin];
        ac.signal.throwIfAborted();
        if (prev && Date.now() - prev.fetchedAt < CACHE_TTL && prev.courses.length) return;
        const data = await adapter.load({ origin, root: document, now: Date.now(), signal: ac.signal });
        // An aborted load may have fallen back to scraping the exam page: discard it.
        if (ac.signal.aborted || !ctx.isValid || (!data.courses.length && !data.tasks.length && prev)) return;
        await saveSnapshot({ origin, platform: lms, fetchedAt: Date.now(), courses: data.courses, tasks: data.tasks });
        await recordGrades(data.courses.filter((c) => c.scorePercent != null).map((c) => ({ key: c.key, pct: c.scorePercent! })));
      } finally {
        if (inFlight === ac) inFlight = null;
      }
    };
    const idle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 3000 }) : ctx.setTimeout(fn, 1500));
    const syncWhenIdle = () => idle(() => void sync().then(refreshData).then(() => idle(() => void indexNews().catch(() => undefined))).catch(() => undefined));
    syncWhenIdle();

    // 5. Reactions — storage watches, not polling.
    const unwatch = [personalTasksItem, lmsTaskStateItem, snapshotsItem, completionLogItem].map((item) =>
      item.watch(() => void refreshData()),
    );
    unwatch.push(newItemsItem.watch(() => void refreshNews()));
    void refreshNews();
    ctx.onInvalidated(() => unwatch.forEach((u) => u()));
    let newsWas = engine.currentSettings.whatsNew;
    let searchWas = engine.currentSettings.classSearch;
    engine.onChange(() => {
      decorate();
      const { whatsNew, classSearch } = engine.currentSettings;
      if (whatsNew !== newsWas || classSearch !== searchWas) {
        newsWas = whatsNew;
        searchWas = classSearch;
        void refreshNews();
        void indexNews();
      }
    });

    const teardown = () => {
      inFlight?.abort();
      inFlight = null;
      clearCardDecorations();
      clearNewMarks();
      shell?.destroy();
      shell = null;
    };
    const safeMode = createSafeModeWatcher({
      doc: document,
      platform: lms,
      href: () => location.href,
      initial: suspended,
      onChange: (v) => {
        suspended = v;
        engine.suspend(v);
        if (v) teardown();
        else {
          ensureShell();
          syncWhenIdle();
        }
      },
      onSettled: decorate,
    });
    ctx.onInvalidated(() => {
      safeMode.destroy();
      teardown();
    });

    // SPA navigation (Canvas, Classroom, Ultra).
    ctx.addEventListener(window, 'wxt:locationchange', ({ newUrl }) => {
      safeMode.navigate(newUrl);
      void refreshData();
      void refreshNews();
    });

    // Ctrl/Cmd+K anywhere on the page.
    ctx.addEventListener(
      window,
      'keydown',
      (e: KeyboardEvent) => {
        // e.key is missing on the synthetic events browsers fire for autofill.
        if (!(e.ctrlKey || e.metaKey) || e.key?.toLowerCase() !== 'k' || e.altKey || e.shiftKey) return;
        if (suspended || safeMode.check()) return;
        e.preventDefault();
        e.stopPropagation();
        ensureShell();
        shell?.togglePalette();
      },
      { capture: true },
    );

    ensureShell();
  },
});

function domReady(): Promise<void> {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((r) => document.addEventListener('DOMContentLoaded', () => r(), { once: true }));
}
