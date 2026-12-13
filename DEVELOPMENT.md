# Bookie development

Free, local-only MV3 extension that themes LMS sites and adds a to-do/planner, grades &
what-if, command palette, focus timer and notes. Built with WXT 0.21 (`srcDir: src`).

## Commands

- `npm run build` → unpacked extension in `dist/chrome-mv3` (load in `chrome://extensions`)
- `npm test` → Vitest (pure logic: grades, GPA, ICS, task merging, themes, adapters, parsing)
- `npm run compile` → `tsc --noEmit`
- `npm run size` → gzipped size report; fails above 160 KB total or 52 KB for the content script
- `npm run icons` → regenerate `src/ui/icons.ts` from `lucide-static`

## Architecture

- `src/entrypoints/background.ts` — service worker. No state in variables. Wakes only on
  storage changes, alarms, messages, install/startup. Owns: Pomodoro alarms + badge +
  notifications, IndexedDB (notes/flashcards), dynamic content-script registration for
  custom domains.
- `src/entrypoints/lms.content/` — the only content script. Vanilla TS. Must never import
  `preact` or anything under `src/pages/`.
- `src/entrypoints/{popup,options,planner}/` — Preact + Tailwind v4 + Basecoat. Shared UI in
  `src/pages/`.
- `src/adapters/` — one `LmsAdapter` per platform. `detect.ts` picks one from URL/DOM.
- `src/features/*` — pure logic (unit-tested) plus vanilla injected panels.
- `src/ui/` — Shadow DOM shell, `h()` helper, Basecoat-pattern CSS, Lucide icons.

## Hard rules

1. **Read-only toward the LMS.** `src/adapters/http.ts` only issues `GET`. Never submit, post,
   click, or mutate LMS state. Cosmetic DOM changes (theme CSS, card nicknames) are fine.
2. **No network except the LMS's own origin.** No telemetry, analytics, CDNs or web fonts.
   The only third-party requests are iframes the user pastes (music) and background image URLs
   the user enters.
3. **Quiz Safe Mode wins.** `features/quiz/safe-mode.ts` runs before anything renders; while
   active, no Bookie style or element exists in the page. `features/quiz/watcher.ts` keeps it
   current; the sidebar is destroyed (not hidden) on entry, so new module-level UI state needs a
   dispose path in `shell.destroy()`.
4. **No polling.** No `setInterval`. Use `MutationObserver` (debounced or throttled,
   disconnected on teardown), storage `watch`, and `browser.alarms` only while a timer runs.
5. **Everything injected lives in a Shadow root**, except the theme `<style>` which must
   restyle the LMS itself.
6. **IndexedDB lives in the extension origin.** Content scripts reach notes through
   background messages (`src/core/messages.ts`, via `features/notes/remote.ts`); validate every
   message. Extension pages use `features/notes/store.ts` directly.
7. Storage: settings/themes → `sync:`; LMS caches, tasks, planner, history → `local:`;
   notes/flashcards → IndexedDB. Uploaded images → `local:img:*` (sync's 8 KB item limit).
8. Follow `DESIGN.md` for every visual decision. Read tokens, never hard-code colors.

## Conventions

- WXT globals (`defineBackground`, `defineContentScript`, `browser`, `storage`) are
  auto-imported. Runtime code goes inside `main()`.
- Pure modules take time as a parameter (`now: number`) so tests are deterministic.
- `noUncheckedIndexedAccess` is on: guard indexed reads.
- Commits: one logical milestone per commit, imperative subject line.
