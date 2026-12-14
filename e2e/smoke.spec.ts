// Loads the built extension (npm run build) in Chromium and serves a fake Canvas site by
// request interception, so no real LMS is contacted.
import { chromium, expect, test, type BrowserContext, type Worker } from '@playwright/test';
import { resolve } from 'node:path';
import { assignmentGroups101, coursesJson, dashboardHtml, enrollments103, ORIGIN, plannerJson, todoJson } from '../src/adapters/fixtures/canvas';

let ctx: BrowserContext;
let sw: Worker;
const errors: string[] = [];

test.beforeAll(async () => {
  const ext = resolve('dist/chrome-mv3');
  ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`],
  });
  sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: 'while(1);' + JSON.stringify(body) });
  await ctx.route(`${ORIGIN}/**`, (route) => {
    const req = route.request();
    if (req.method() !== 'GET') throw new Error(`Bookie sent ${req.method()} ${req.url()}`);
    const p = new URL(req.url()).pathname;
    if (p === '/api/v1/users/self/courses') return route.fulfill(json(coursesJson));
    if (p === '/api/v1/courses/103/enrollments') return route.fulfill(json(enrollments103));
    if (p.endsWith('/enrollments')) return route.fulfill(json([]));
    if (p === '/api/v1/planner/items') return route.fulfill(json(plannerJson));
    if (p === '/api/v1/users/self/todo') return route.fulfill(json(todoJson));
    if (p.endsWith('/assignment_groups')) return route.fulfill(json(assignmentGroups101));
    return route.fulfill({ status: 200, contentType: 'text/html', body: `<!doctype html><html><head><title>Canvas</title></head><body>${dashboardHtml}</body></html>` });
  });
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(`${p.url()}: ${e.message}`)));
});

test.afterAll(async () => ctx?.close());

test('themes the dashboard, mounts the sidebar and caches LMS data', async () => {
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/`);
  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${new URL(sw.url()).host}/popup.html`);
  const allow = popup.getByRole('button', { name: 'Allow LMS access' });
  await expect(allow).toBeVisible();
  await expect(page.locator('style#bookie-theme, bookie-ui')).toHaveCount(0);
  await allow.click();
  await expect(allow).toHaveCount(0);
  await popup.close();
  await page.reload();
  await expect(page.locator('style#bookie-theme')).toHaveCount(1);
  await expect(page.locator('bookie-ui')).toHaveCount(1);
  const css = await page.locator('style#bookie-theme').textContent();
  expect(css).toContain('--ic-brand-primary');
  expect(css).not.toContain('invert');

  await expect.poll(async () => sw.evaluate(async () => {
    const { snapshots } = await (globalThis as any).chrome.storage.local.get('snapshots');
    const s = snapshots?.['https://school.instructure.com'];
    return s ? `${s.courses.length} courses, ${s.tasks.length} tasks` : 'none';
  }), { timeout: 10_000 }).toBe('3 courses, 5 tasks');

  // Grade badge rendered on a course card (closed shadow host)
  await expect(page.locator('bookie-badge').first()).toBeAttached();
  const options = await ctx.newPage();
  await options.goto(`chrome-extension://${new URL(sw.url()).host}/options.html#data`);
  await options.getByRole('button', { name: 'Turn off LMS access' }).click();
  await expect(page.locator('style#bookie-theme, bookie-ui, bookie-badge')).toHaveCount(0);
  await options.getByRole('button', { name: 'Allow LMS access' }).click();
  await expect(options.getByRole('button', { name: 'Turn off LMS access' })).toBeVisible();
  await options.close();
  await page.close();
});

test('the sample planner works without an LMS session and keeps edits out of the real planner', async () => {
  const popup = await ctx.newPage();
  const base = `chrome-extension://${new URL(sw.url()).host}`;
  await popup.goto(`${base}/options.html#data`);
  const opened = ctx.waitForEvent('page');
  await popup.getByRole('button', { name: 'Try sample planner' }).click();
  const sample = await opened;
  await expect(sample.getByRole('heading', { name: 'Week planner' })).toBeVisible();
  const blocks = sample.locator('.time-block');
  const count = await blocks.count();
  expect(count).toBeGreaterThan(0);
  await sample.getByRole('button', { name: 'Block', exact: true }).first().click();
  await expect(blocks).toHaveCount(count + 1);
  await sample.getByRole('button', { name: 'Sample grades' }).click();
  await expect(sample.getByRole('heading', { name: 'Grades & GPA' })).toBeVisible();
  await sample.getByLabel('Current grade %').fill('90');
  await expect(sample.getByText('You need 90% on the final.')).toBeVisible();
  await sample.goto(`${base}/planner.html#week`);
  await expect(blocks).toHaveCount(0);
  await sample.close();
  await popup.close();
});

test('Quiz Safe Mode leaves quiz pages untouched', async () => {
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/courses/101/quizzes/7/take`);
  await page.waitForTimeout(1500);
  await expect(page.locator('style#bookie-theme')).toHaveCount(0);
  await expect(page.locator('bookie-ui, bookie-badge, [data-bk-slot]')).toHaveCount(0);
  await page.close();
});

test('the welcome tour themes the page live and saves dashboard choices', async () => {
  const id = new URL(sw.url()).host;
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${id}/welcome.html`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Canvas, but way better\./);
  await page.getByRole('button', { name: /Let’s go/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Pick your favorite vibe\./);
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.getByRole('button', { name: 'Use Mint Soda theme' }).click();
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--bk-accent').trim().toUpperCase())).toBe('#0B6E52');
  await page.keyboard.press('ArrowRight');
  await page.getByRole('switch', { name: 'Grades on cards' }).uncheck();
  await page.getByRole('switch', { name: 'Grades on cards' }).check();
  await page.getByRole('group', { name: 'Columns' }).getByRole('button', { name: '4' }).click();
  await expect.poll(() => sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings.gridColumns)).toBe(4);
  await page.getByRole('group', { name: 'Columns' }).getByRole('button', { name: 'Auto' }).click();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('switch', { name: 'Class Search' })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Peek' })).toBeChecked();
  for (const title of ['Connect Bookie to Canvas.', 'You’re all set. Enjoy!']) {
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(new RegExp(title.replace('.', '\\.')));
  }
  await expect.poll(() => sw.evaluate(async () => (await (globalThis as any).chrome.storage.local.get('onboarded')).onboarded)).toBe(true);
  await page.close();
});

test('popup tabs quick-add a task, switch theme and toggle Canvas polish', async () => {
  const id = new URL(sw.url()).host;
  const site = await ctx.newPage();
  await site.goto(`${ORIGIN}/`);
  const css = site.locator('style#bookie-theme');
  await expect(site.locator('.ic-DashboardCard[data-bk-slot]').first()).toBeAttached();

  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 420, height: 560 });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.getByRole('tab', { name: 'To-do' }).click();
  await popup.getByLabel('New task title').fill('Popup quick add');
  await popup.getByRole('button', { name: 'Add', exact: true }).click();
  await expect(popup.getByRole('status')).toContainText('Popup quick add');

  for (const name of ['Grades', 'More', 'Themes']) await popup.getByRole('tab', { name }).click();
  await popup.getByRole('button', { name: 'Light', exact: true }).click();
  await popup.getByRole('button', { name: 'Use Vintage Paper theme' }).click();
  await expect.poll(() => css.textContent()).toContain('--bk-accent:#214E73');
  await popup.getByText('Canvas dashboard').click();
  await popup.getByRole('group', { name: 'Columns' }).getByRole('button', { name: '3' }).click();
  await expect.poll(() => css.textContent()).toContain('grid-template-columns:repeat(3,');
  await popup.getByRole('group', { name: 'Columns' }).getByRole('button', { name: 'Auto' }).click();
  await popup.getByRole('switch', { name: /Hide Canvas/ }).check();
  await expect.poll(() => css.textContent()).toContain('#right-side-wrapper{display:none');
  await popup.getByRole('switch', { name: /Hide Canvas/ }).uncheck();
  await expect.poll(() => css.textContent()).not.toContain('#right-side-wrapper{display:none');

  // Cards scroll inside the panel; they are never squashed to fit it.
  await popup.getByRole('tab', { name: 'To-do' }).click();
  expect(await popup.locator('ul.task-rows').evaluateAll((els) => els.length > 0 && els.every((e) => e.scrollHeight <= e.clientHeight + 1))).toBe(true);

  // What-if opens the planner's final-score calculator filled in for that course.
  await popup.getByRole('tab', { name: 'Grades' }).click();
  const opened = ctx.waitForEvent('page');
  await popup.getByRole('button', { name: /final in BIO 201/ }).click();
  const planner = await opened;
  await expect(planner.getByRole('heading', { name: 'Score needed on the final: BIO 201' })).toBeVisible();
  await expect(planner.getByLabel('Current grade %')).toHaveValue('88.42');
  await planner.close();

  // The popup must never scroll sideways.
  expect(await popup.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(420);
  const wordmark = popup.getByRole('heading', { name: 'Bookie', exact: true });
  await expect(wordmark.getByRole('img')).toHaveJSProperty('naturalHeight', 96);
  const settingsButton = popup.getByRole('button', { name: 'Settings', exact: true });
  const buttonSize = await settingsButton.evaluate((button) => ({
    layout: parseFloat(getComputedStyle(button).width),
    visible: button.getBoundingClientRect().width,
  }));
  expect(buttonSize.visible / buttonSize.layout).toBeCloseTo(1.2);
  await expect(settingsButton).toBeInViewport({ ratio: 1 });
  // The extras live under More, one tap away.
  await popup.getByRole('tab', { name: 'More' }).click();
  await expect(popup.getByRole('button', { name: /Planner/ })).toBeInViewport({ ratio: 1 });
  await popup.getByRole('button', { name: /Focus timer/ }).click();
  await expect(popup.getByRole('timer')).toBeVisible();
  await popup.close();
  await site.close();
});

test('Quiz Safe Mode tears down and restores across SPA navigation', async () => {
  const page = await ctx.newPage();
  await page.goto(`${ORIGIN}/`);
  const ours = page.locator('bookie-ui, bookie-badge, style#bookie-theme');
  await expect(page.locator('bookie-badge').first()).toBeAttached();
  const before = await ours.count();

  await page.evaluate(() => history.pushState({}, '', '/courses/101/quizzes/7/take'));
  await expect(ours).toHaveCount(0);
  await page.keyboard.press('Control+k');
  await expect(ours).toHaveCount(0);

  await page.evaluate(() => history.pushState({}, '', '/'));
  await expect(ours).toHaveCount(before);

  // Exam content on an ordinary address counts too, and so does its removal.
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<form id="submit_quiz_form"></form>'));
  await expect(ours).toHaveCount(0);
  await page.evaluate(() => document.getElementById('submit_quiz_form')!.remove());
  await expect(ours).toHaveCount(before);
  await page.close();
});

test('extension pages are dark before the first paint', async () => {
  const id = new URL(sw.url()).host;
  const open = async () => {
    const page = await ctx.newPage();
    await page.emulateMedia({ colorScheme: 'light' }); // so only Bookie's own setting can darken it
    // Record the theme at the instant <body> appears: before any module script has run.
    await page.addInitScript(() => {
      new MutationObserver((_, mo) => {
        if (!document.body) return;
        (window as any).darkAtBody = document.documentElement.classList.contains('dark');
        mo.disconnect();
      }).observe(document, { childList: true, subtree: true });
    });
    await page.goto(`chrome-extension://${id}/popup.html`);
    return page;
  };
  const setDark = (darkMode: string) => sw.evaluate((m) => (globalThis as any).chrome.storage.sync.set({ settings: { darkMode: m } }), darkMode);

  await setDark('dark');
  const first = await open();
  await expect(first.locator('html')).toHaveClass(/dark/); // applied and cached
  await first.close();
  const second = await open();
  expect(await second.evaluate(() => (window as any).darkAtBody)).toBe(true);
  await second.close();
  await setDark('system');
});

test('extension pages render without errors', async () => {
  const id = new URL(sw.url()).host;
  for (const [path, text] of [['popup.html', 'searches your classes'], ['welcome.html', 'Canvas, but way better.'], ['planner.html#agenda', 'Agenda'], ['planner.html#week', 'Week planner'], ['planner.html#grades', 'Grades & GPA'], ['planner.html#notes', 'Notes & flashcards'], ['planner.html#focus', 'Focus'], ['options.html#themes', 'Themes'], ['options.html#domains', 'School websites']] as const) {
    const page = await ctx.newPage();
    await page.goto(`chrome-extension://${id}/${path}`);
    const target = path.includes('#') || path === 'welcome.html' ? page.getByRole('heading', { level: 1, name: text }) : page.getByText(text).first();
    await expect(target).toBeVisible();
    await page.screenshot({ path: `e2e/screens/${path.replace(/[#.]/g, '-')}.png`, fullPage: true });
    await page.close();
  }
  expect(errors).toEqual([]);
});

test('Canvas calendar follows the active Bookie theme', async () => {
  const page = await ctx.newPage();
  const settings = await sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings);
  const setTheme = (darkMode: 'light' | 'dark', themeLms: boolean) =>
    sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), { ...settings, darkMode, themeLms });
  try {
    await page.route(`${ORIGIN}/calendar`, (route) => route.fulfill({
      contentType: 'text/html',
      body: `<!doctype html><style>
        #calendar-app .fc-body, #calendar-app .agenda-wrapper, #minical, .event-details { background: white; color: black; }
        #calendar-app .fc-event { background: white; color: black; border: 1px solid rgb(20, 100, 200); }
      </style>
      <div id="calendar-app">
        <table><tbody class="fc-body"><tr><td>Calendar grid</td></tr></tbody></table>
        <div class="agenda-wrapper">Agenda</div>
        <a class="fc-event"><span class="fc-title">Assignment</span></a>
      </div>
      <div id="minical">Mini calendar</div><div class="event-details">Event details</div>`,
    }));
    await setTheme('light', true);
    await page.goto(`${ORIGIN}/calendar`);
    const surfaces = page.locator('.fc-body, .agenda-wrapper, #minical, .event-details');
    const colors = () => surfaces.evaluateAll((elements) => elements.map((surface) => getComputedStyle(surface).backgroundColor));
    const light = await colors();
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'light');
    await setTheme('dark', true);
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark');
    await expect.poll(colors).not.toEqual(light);
    const dark = await colors();
    expect(new Set(dark).size).toBe(1);
    expect(dark).not.toContain('rgb(255, 255, 255)');
    await expect(page.locator('.fc-event')).toHaveCSS('border-top-color', 'rgb(20, 100, 200)');
    await setTheme('dark', false);
    await expect.poll(colors).toEqual(Array(4).fill('rgb(255, 255, 255)'));
  } finally {
    await sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), settings);
    await page.close();
  }
});

test('entrance motion can be changed, disabled, and reduced by the system', async () => {
  const page = await ctx.newPage();
  const settings = await sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings);
  const optionsUrl = `chrome-extension://${new URL(sw.url()).host}/options.html#appearance`;
  try {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto(optionsUrl);
    const motion = page.getByLabel('Entrance animations');
    const card = page.locator('main .card').first();
    await expect(motion).toHaveValue('slide');
    await expect(card).toHaveCSS('animation-name', 'slide');
    await motion.selectOption('pop');
    await expect(card).toHaveCSS('animation-name', 'pop');
    await page.reload();
    await expect(motion).toHaveValue('pop');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(card).toHaveCSS('animation-duration', '0s');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await motion.selectOption('none');
    await expect(card).toHaveCSS('animation-name', 'none');
  } finally {
    await sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), settings);
    await page.close();
  }
});

test('Canvas dark mode covers course surfaces and preserves semantic InstUI controls', async () => {
  const page = await ctx.newPage();
  const settings = await sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings);
  try {
    await sw.evaluate((old) => (globalThis as any).chrome.storage.sync.set({ settings: { ...old, darkMode: 'dark', darkThemeId: 'notion-night', themeLms: true } }), settings);
    const url = `${ORIGIN}/courses/101/assignments/syllabus`;
    await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: `<!doctype html>
      <style>
        .header-bar, #files-table, .kl_flex_column, #syllabus .day_date, .conversations__header { background: white; color: black; }
        .css-neutral-baseButton__content { background: #f5f5f5; color: black; }
        .css-danger-baseButton__content { background: #b00020; color: white; }
        .css-primary-baseButton__content { background: #0747a6; color: white; }
      </style>
      <main id="application">
        <header class="header-bar page-toolbar">Toolbar</header>
        <div id="files-table">File table</div>
        <div class="kl_wrapper"><div class="kl_flex_column">DesignPLUS</div></div>
        <table id="syllabus"><tr><th class="day_date">Due date</th></tr></table>
        <button data-testid="files-search-button"><span class="css-neutral-baseButton__content">Search</span></button>
        <button data-color="danger" aria-label="Settings"><span class="css-danger-baseButton__content">Delete</span></button>
        <button data-variant="primary" aria-label="Settings"><span class="css-primary-baseButton__content">Save</span></button>
        <div id="conversations"><header class="conversations__header">Mailbox</header></div>
        <section class="user_content">
          <div style="background-color:rgb(191, 237, 210)"><span style="color:white">Mint text</span> <code>Mint code</code></div>
          <div style="background-color:rgb(19, 20, 30); color:white">Dark cell</div>
        </section>
      </main>` }));
    await page.goto(url);
    await expect(page.locator('.header-bar')).toHaveCSS('background-color', 'rgb(21, 20, 18)');
    for (const selector of ['#files-table', '.kl_flex_column', '#syllabus .day_date'])
      await expect(page.locator(selector)).toHaveCSS('background-color', 'rgb(33, 31, 29)');
    await expect(page.getByText('Search', { exact: true })).toHaveCSS('background-color', 'rgb(44, 41, 37)');
    await expect(page.getByText('Delete', { exact: true })).toHaveCSS('background-color', 'rgb(176, 0, 32)');
    await expect(page.getByText('Save', { exact: true })).toHaveCSS('background-color', 'rgb(7, 71, 166)');
    await expect(page.locator('.conversations__header')).toHaveCSS('background-color', 'rgb(44, 41, 37)');
    await expect(page.getByText('Mint text', { exact: true })).toHaveCSS('color', 'rgb(26, 25, 23)');
    await expect(page.getByText('Mint code', { exact: true })).toHaveCSS('color', 'rgb(245, 242, 238)');
    await expect(page.getByText('Dark cell', { exact: true })).toHaveCSS('color', 'rgb(255, 255, 255)');
  } finally {
    await sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), settings);
    await page.close();
  }
});

test('all extension pages start dark with stale light theme hints', async () => {
  const id = new URL(sw.url()).host;
  const settings = await sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings);
  await sw.evaluate((old) => (globalThis as any).chrome.storage.sync.set({ settings: { ...old, darkMode: 'dark' } }), settings);
  try {
    for (const path of ['popup.html', 'options.html', 'planner.html']) {
      const page = await ctx.newPage();
      try {
        await page.emulateMedia({ colorScheme: 'light' });
        await page.goto(`chrome-extension://${id}/${path}`);
        await expect(page.locator('html')).toHaveClass(/dark/);
        await page.evaluate(() => localStorage.setItem('bk-theme', JSON.stringify({ mode: 'light', vars: { '--bk-bg': '#FFFFFF' } })));
        await page.addInitScript(() => {
          new MutationObserver((_, observer) => {
            if (!document.body) return;
            document.documentElement.dataset.testBootBg = getComputedStyle(document.documentElement).backgroundColor;
            observer.disconnect();
          }).observe(document, { childList: true, subtree: true });
        });
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-test-boot-bg', 'rgb(21, 20, 18)');
        await expect(page.locator('html')).toHaveClass(/dark/);
      } finally {
        await page.close();
      }
    }
  } finally {
    await sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), settings);
  }
});

test('packaged surfaces cover the other LMSes only while theming is enabled', async () => {
  const settings = await sw.evaluate(async () => (await (globalThis as any).chrome.storage.sync.get('settings')).settings);
  try {
    const setTheming = (themeLms: boolean) => sw.evaluate((value) => (globalThis as any).chrome.storage.sync.set({ settings: value }),
      { ...settings, darkMode: 'dark', darkThemeId: 'notion-night', themeLms });
    const samples = [
      ['demo.brightspace.com', '<div class="d2l-navigation-s-header" id="surface">Brightspace</div>', 'rgb(21, 20, 18)'],
      ['demo.blackboard.com', '<div class="panel-footer" id="surface">Blackboard</div>', 'rgb(33, 31, 29)'],
      ['demo.moodlecloud.com', '<nav class="secondary-navigation"><div class="nav-tabs"><a class="nav-link active" id="surface">Moodle</a></div></nav>', 'rgb(33, 31, 29)'],
      ['classroom.google.com', '<div role="toolbar" id="surface">Classroom</div>', 'rgb(33, 31, 29)'],
    ] as const;
    for (const [host, markup, expected] of samples) {
      const page = await ctx.newPage();
      try {
        await setTheming(true);
        await page.route(`https://${host}/**`, (route) => route.fulfill({
          contentType: 'text/html', body: `<!doctype html><style>#surface{background:white}</style>${markup}`,
        }));
        await page.goto(`https://${host}/`);
        await expect(page.locator('#surface')).toHaveCSS('background-color', expected);
        await setTheming(false);
        await expect(page.locator('#surface')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
      } finally {
        await page.close();
      }
    }
  } finally {
    await sw.evaluate((settings) => (globalThis as any).chrome.storage.sync.set({ settings }), settings);
  }
});

test('the native toolbar popup reserves room for its scrollable panel', async () => {
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  let popupId: string | undefined;
  try {
    await page.bringToFront();
    await sw.evaluate(() => (globalThis as any).chrome.action.openPopup());
    const { targetInfos } = await cdp.send('Target.getTargets');
    popupId = targetInfos.find((target) => target.url.endsWith('/popup.html'))?.targetId;
    if (!popupId) throw new Error('The toolbar popup did not open');
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: popupId });
    // Chromium exposes the toolbar popup as a debugger target, outside BrowserContext.pages().
    const response = new Promise<{ viewport: number; panel: number; footer: number }>((resolve, reject) => {
      cdp.on('Target.receivedMessageFromTarget', (event) => {
        if (event.sessionId !== sessionId) return;
        const response = JSON.parse(event.message);
        if (response.id !== 1) return;
        const dimensions = response.result?.result.value;
        if (dimensions) resolve(dimensions);
        else reject(new Error('Could not measure the toolbar popup'));
      });
    });
    await cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({
      id: 1, method: 'Runtime.evaluate', params: { awaitPromise: true, returnByValue: true, expression: `
        new Promise((resolve) => {
          function measure() {
            const panel = document.querySelector('[role=tabpanel]');
            const footer = document.querySelector('footer');
            if (!panel || !footer) return requestAnimationFrame(measure);
            resolve({ viewport: innerHeight, panel: panel.clientHeight, footer: footer.getBoundingClientRect().bottom });
          }
          requestAnimationFrame(measure);
        })` },
    }) });
    const { viewport, panel, footer } = await response;
    expect(viewport).toBeGreaterThan(440);
    expect(panel).toBeGreaterThan(180);
    expect(footer).toBeLessThanOrEqual(viewport);
  } finally {
    if (popupId) await cdp.send('Target.closeTarget', { targetId: popupId }).catch(() => {});
    await cdp.detach();
    await page.close();
  }
});
