// Store screenshots and promo tiles, shot on a realistic Canvas mock (store/canvas-mock.mjs).
// Run from the repo root after npm run build:   node store/capture.mjs
// --icons renders the padded Web Store icon before building. --raw-only stops after the raw shots.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from '@playwright/test';
import * as mock from './canvas-mock.mjs';

const logo = `data:image/png;base64,${(await readFile('assets/bookie-v3.png')).toString('base64')}`;

if (process.argv.includes('--icons')) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const icon = await page.evaluate(async (url) => {
      const image = new Image();
      image.src = url;
      await image.decode();
      const source = document.createElement('canvas');
      source.width = image.width;
      source.height = image.height;
      const input = source.getContext('2d');
      input.drawImage(image, 0, 0);
      const { data } = input.getImageData(0, 0, source.width, source.height);
      let left = source.width, top = source.height, right = 0, bottom = 0;
      for (let y = 0; y < source.height; y++) {
        for (let x = 0; x < source.width; x++) {
          // The source cutout has a few almost-transparent pixels outside the logo.
          if (data[(y * source.width + x) * 4 + 3] <= 8) continue;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
      const width = right - left + 1, height = bottom - top + 1;
      const scale = 128 / Math.max(width, height);
      const w = Math.round(width * scale), h = Math.round(height * scale);
      const target = document.createElement('canvas');
      target.width = target.height = 128;
      const ctx = target.getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, left, top, width, height, Math.round((128 - w) / 2), Math.round((128 - h) / 2), w, h);
      return target.toDataURL('image/png').split(',')[1];
    }, logo);
    await writeFile('public/icon/128.png', Buffer.from(icon, 'base64'));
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
    // Bookie insets the page by 14px; the "after" shot is 14px larger so boards.mjs can line it up.
    await set({ darkMode: 'light', lightThemeId: 'art-holo', showSidebarLauncher: false, gridColumns: 'auto' }, { lmsAccess: false });
    await visit('/?hero'); await snap('plain');
    await set({ darkMode: 'light', lightThemeId: 'art-holo', gridColumns: 'auto' });
    const { HERO_INSET } = await import('./boards.mjs');
    await page.setViewportSize({ width: 1440 + HERO_INSET, height: 900 + HERO_INSET });
    await visit('/?hero', 3000); await click('.launcher'); await click('#bk-tab-themes'); await page.waitForTimeout(800); await snap('holo');
    await page.setViewportSize({ width: 1440, height: 900 });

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
