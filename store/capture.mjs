// Store screenshots and promo tiles, shot on a realistic Canvas mock (store/canvas-mock.mjs).
// Run from the repo root after npm run build:   node store/capture.mjs
// --icons renders the toolbar icons and the Web Store icon from assets/app-icon-*.svg before building. --raw-only stops after the raw shots.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import * as mock from './canvas-mock.mjs';

const logo = `data:image/svg+xml;base64,${(await readFile('assets/app-icon-halftone.svg')).toString('base64')}`;

if (process.argv.includes('--icons')) {
  // Both app icon choices (Settings > Appearance > App icon), drawn from their SVGs at each size.
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const [name, prefix] of [['halftone', ''], ['peek', 'peek-']]) {
      const svg = (await readFile(`assets/app-icon-${name}.svg`)).toString('base64');
      for (const size of [16, 32, 48, 128]) {
        await page.setViewportSize({ width: size, height: size });
        await page.setContent(`<style>html,body{margin:0;background:transparent}img{display:block}</style><img src="data:image/svg+xml;base64,${svg}" width="${size}" height="${size}">`);
        await page.locator('img').evaluate((img) => img.decode());
        const png = await page.screenshot({ omitBackground: true });
        await writeFile(`public/icon/${prefix}${size}.png`, png);
        if (!prefix && size === 128) await writeFile('store/assets/store-icon-128.png', png);
      }
    }
  } finally {
    await browser.close();
  }
  process.exit(0);
}


const ORIGIN = 'https://school.instructure.com';
const output = resolve('store/assets');
const raw = resolve('store/assets/raw');
const now = new Date(); now.setHours(12, 20, 0, 0);
const dataUrl = async (path, type = 'image/png') => `data:${type};base64,${(await readFile(path)).toString('base64')}`;

// ------------------------------------------------------------------ raw Canvas scenes

async function shoot() {
  const extension = resolve('dist/chrome-mv3');
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium', viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: 'light',
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const set = (settings, local = {}) => worker.evaluate(async ([s, l]) => {
      await chrome.storage.sync.set({ settings: { motion: 'none', gridColumns: 3, ...s } });
      await chrome.storage.local.set({ onboarded: true, lmsAccess: true, sidebarTab: 'themes', ...l });
    }, [settings, local]);
    // What's New: Bookie last looked at BIO 201 before the teacher posted three Week 8 items.
    const added = ['file:715', 'page:mitosis-study-guide', 'assignment:5003'];
    const known = [...mock.MODULES.flatMap((m) => m.items.map((it) => ({ Page: `page:${it.page_url}`, File: `file:${it.content_id}`, Assignment: `assignment:${it.content_id}`,
      Quiz: `quiz:${it.content_id}`, Discussion: `discussion:${it.content_id}`, ExternalUrl: `link:${it.id}` })[it.type])), 'file:730', 'file:731'].filter((id) => !added.includes(id));
    await worker.evaluate((seen) => chrome.storage.local.set({ newItems: seen }), { [`${ORIGIN}|101`]: Object.fromEntries(known.map((id) => [id, 0])) });
    const todos = mock.plannerItems(now).slice(0, 4).map((p) => ({ title: p.plannable.title, url: p.html_url, course: p.context_name, meta: `${p.plannable.points_possible} points · Due ${new Date(p.plannable_date).toLocaleDateString('en-US', { weekday: 'long' })} at 11:59pm` }));
    await context.route('https://**/*', (route) => {
      const u = new URL(route.request().url());
      if (u.origin !== ORIGIN || route.request().method() !== 'GET') return route.abort();
      if (u.pathname === '/courses/101/files/790/preview') return route.fulfill({ contentType: 'image/svg+xml', body: mock.SIGNAL_IMAGE });
      const api = mock.canvasApi(u.pathname, u.search, now);
      if (api !== undefined) return route.fulfill({ contentType: 'application/json', body: 'while(1);' + JSON.stringify(api) });
      if (u.pathname.startsWith('/api/')) return route.fulfill({ contentType: 'application/json', body: 'while(1);[]' });
      const html = u.pathname.endsWith('/modules') ? mock.modulesPage(now) : u.pathname.endsWith('/grades') ? mock.gradesPage(now) : mock.dashboardPage(todos, { bare: u.search === '?hero' });
      return route.fulfill({ contentType: 'text/html', body: html.replace(/<link rel="stylesheet" href="https:\/\/fonts[^>]+>/, '') });
    });
    await mkdir(raw, { recursive: true });

    const page = await context.newPage();
    /** Clicks inside Bookie's closed shadow root, through DevTools. */
    const click = async (selector) => {
      const cdp = await context.newCDPSession(page);
      try {
        const { root } = await cdp.send('DOM.getDocument', { depth: 3, pierce: true });
        const find = (n) => n.localName === 'bookie-ui' ? n : n.children?.map(find).find(Boolean);
        const host = find(root);
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: host.shadowRoots[0].nodeId, selector });
        if (!nodeId) throw new Error('Not found: ' + selector);
        const { model } = await cdp.send('DOM.getBoxModel', { nodeId });
        const [x1, y1, , , x3, y3] = model.border;
        await page.mouse.click((x1 + x3) / 2, (y1 + y3) / 2);
      } finally { await cdp.detach(); }
      await page.waitForTimeout(500);
    };
    const visit = async (path, wait = 1600) => { await page.goto(ORIGIN + path); await page.waitForTimeout(wait); };
    const snap = (name) => page.screenshot({ path: `${raw}/${name}.png` });

    // 1. Before and after: the same dashboard, plain and with Bookie.
    // No To Do column, and Canvas's own card grid, so every card sits in the same spot on both sides.
    // Both shots record where the cards sit, so boards.mjs can line the two halves up card for card.
    await set({ darkMode: 'light', lightThemeId: 'art-holo', showSidebarLauncher: false, gridColumns: 'auto' }, { lmsAccess: false });
    const cards = () => page.$$eval('.ic-DashboardCard', (els) => els.map((e) => { const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));
    await visit('/?hero'); await snap('plain'); const plainCards = await cards();
    await set({ darkMode: 'light', lightThemeId: 'art-holo', gridColumns: 'auto' });
    await visit('/?hero', 3000); await click('.launcher'); await click('#bk-tab-themes'); await page.waitForTimeout(800); await snap('holo');
    await writeFile(`${raw}/hero.json`, JSON.stringify({ plain: plainCards, holo: await cards() }));

    // 2. Themes, right in the sidebar.
    await set({ darkMode: 'light', lightThemeId: 'art-firstlight' });
    await visit('/'); await click('.launcher'); await click('#bk-tab-themes'); await snap('themes');

    // 3. Class Search.
    await set({ darkMode: 'light', lightThemeId: 'mint-soda' });
    await visit('/courses/101/modules', 2200);
    await page.keyboard.press('Control+k'); await page.waitForTimeout(1200);
    await page.keyboard.type('cell', { delay: 30 }); await page.waitForTimeout(900);
    await snap('search');

    // 4. Peek.
    await set({ darkMode: 'dark', darkThemeId: 'polar-night' });
    await visit('/courses/101/modules', 2000);
    await page.getByRole('link', { name: 'Overview: How cells talk' }).focus();
    await page.keyboard.press('Space'); await page.waitForTimeout(1400);
    await snap('peek');

    // 5. To-do.
    await set({ darkMode: 'light', lightThemeId: 'butter' }, { sidebarTab: 'today' });
    await visit('/', 2200); await click('.launcher'); await page.waitForTimeout(600); await snap('todo');

    // 6. What's New: tags on the modules page.
    await set({ darkMode: 'light', lightThemeId: 'notion-vivid' });
    await visit('/courses/101/modules', 2500);
    await page.evaluate(() => document.querySelector('#context_module_13')?.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(400); await snap('news-tags');

    // 7. Grades and what-if.
    await set({ darkMode: 'dark', darkThemeId: 'neon-tokyo' }, { sidebarTab: 'grades' });
    await visit('/', 2200); await click('.launcher'); await page.waitForTimeout(500); await snap('grades');
    await click('.course-row'); await page.waitForTimeout(1200); await snap('whatif');
  } finally {
    await context.close();
  }
}

if (!process.argv.includes('--boards-only')) await shoot();
if (process.argv.includes('--raw-only')) process.exit(0);
const { renderBoards } = await import('./boards.mjs');
await renderBoards({ raw, output, logo, dataUrl, font: pathToFileURL(resolve('public/parkinsans-latin.woff2')).href, wordmark: await dataUrl('public/wordmark.png') });
