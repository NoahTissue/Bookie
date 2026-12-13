// Run from the repo root with Node 22.12+, Playwright Chromium, and npm run build.
// Use --icons to render the padded Web Store icon before building.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { assignmentGroups101, coursesJson, enrollments103, ORIGIN, plannerJson, todoJson } from '../src/adapters/fixtures/canvas.ts';

const output = resolve('store/assets');
const logo = `data:image/png;base64,${(await readFile('assets/bookie-v2.png')).toString('base64')}`;
const design = await readFile('DESIGN.md', 'utf8');
const paper = design.match(/bg: "(#[0-9A-F]+)"/)[1];
const ink = design.match(/text: "(#[0-9A-F]+)"/)[1];
const blue = design.match(/accent: "(#[0-9A-F]+)"/)[1];
const viewport = { width: 1280, height: 800 };
const timezoneId = 'America/New_York';
const dateKey = (date) => new Intl.DateTimeFormat('sv-SE', { timeZone: timezoneId }).format(date);
const caption = (date, options) => new Intl.DateTimeFormat('en-US', { timeZone: timezoneId, ...options }).format(date);
const today = new Date(`${dateKey(new Date())}T16:20:00Z`);
const day = (offset) => new Date(today.getTime() + offset * 86_400_000);
const dueDate = (offset) => `${dateKey(day(offset + 1))}T04:59:00Z`;
const weekday = (today.getUTCDay() + 6) % 7;
const mockCourses = [{ ...coursesJson[0], enrollments: [{ ...coursesJson[0].enrollments[0], computed_current_score: 87.93 }] }, ...coursesJson.slice(1)];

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
      const scale = 96 / Math.max(width, height);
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

const extension = resolve('dist/chrome-mv3');
const context = await chromium.launchPersistentContext('', {
  channel: 'chromium',
  viewport,
  timezoneId,
  colorScheme: 'light',
  reducedMotion: 'reduce',
  args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
});

try {
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  const base = `chrome-extension://${new URL(worker.url()).host}`;
  const setLocal = (data) => worker.evaluate((input) => chrome.storage.local.set(input), data);
  const setSync = (data) => worker.evaluate((input) => chrome.storage.sync.set(input), data);
  const theme = {
    id: 'fieldwork', name: 'Fieldwork', mode: 'light', font: 'system', radius: 9,
    colors: { bg: '#EEF1EB', surface: '#FCFDF9', surface2: '#E6EBE3', border: '#BDC9BF', text: '#1B2825', muted: '#475A53', accent: '#285754', accentText: '#FFFFFF', highlight: '#E7BB4E', danger: '#A33038', success: '#285D47' },
    cardGradients: [['#3E7771', '#294C52'], ['#A77950', '#76523D'], ['#536993', '#3D4A74']],
  };
  const settings = { lightThemeId: theme.id, darkThemeId: 'pantone-peri-dark', darkMode: 'light', gridColumns: 3, motion: 'none' };
  await setSync({ settings, themeIndex: [theme.id], [`theme:${theme.id}`]: theme });
  await setLocal({ lmsAccess: true });
  await mkdir(output, { recursive: true });

  const dates = [0, 0, 2, null, 2].map((offset) => offset === null ? null : dueDate(offset));
  const plannerItems = plannerJson.map((item, index) => dates[index] ? {
    ...item, plannable_date: dates[index], plannable: { ...item.plannable, due_at: dates[index], todo_date: dates[index] },
  } : item);
  const todos = todoJson.map((item, index) => ({ ...item, assignment: { ...item.assignment, due_at: dueDate(index === 1 ? 0 : 1) } }));
  const json = (body) => ({ contentType: 'application/json', body: `while(1);${JSON.stringify(body)}` });
  await context.route('https://**/*', (route) => {
    if (/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(route.request().url())) return route.continue();
    const { origin, pathname } = new URL(route.request().url());
    if (origin !== ORIGIN || route.request().method() !== 'GET') return route.abort();
    if (pathname === '/api/v1/users/self/courses') return route.fulfill(json(mockCourses));
    if (pathname === '/api/v1/courses/103/enrollments') return route.fulfill(json(enrollments103));
    if (pathname === '/api/v1/planner/items') return route.fulfill(json(plannerItems));
    if (pathname === '/api/v1/users/self/todo') return route.fulfill(json(todos));
    if (pathname.endsWith('/assignment_groups')) return route.fulfill(json(assignmentGroups101));
    if (pathname === '/api/v1/courses/101') return route.fulfill(json(coursesJson[0]));
    if (pathname.startsWith('/api/')) return route.fulfill(json([]));
    return route.fulfill({ contentType: 'text/html', body: workspace(pathname.endsWith('/grades')) });
  });

  const open = async (url, size = viewport) => {
    const page = await context.newPage();
    await page.setViewportSize(size);
    await page.clock.setFixedTime(today);
    await page.goto(url);
    return page;
  };
  const save = async (page, file) => {
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    return page.screenshot({ path: resolve(output, file), animations: 'disabled' });
  };

  const dashboard = await open(ORIGIN);
  await expect(dashboard.locator('bookie-badge')).toHaveCount(3);
  const tasks = [
    { id: 'study-1', title: 'Review cell signaling notes', offset: 0, course: 0 },
    { id: 'study-2', title: 'Sketch integration strategies', offset: 0, course: 1, done: true },
    { id: 'study-3', title: 'Outline primary source essay', offset: 1, course: 2 },
    { id: 'study-4', title: 'Prep for the study group', offset: 2 },
    { id: 'study-5', title: 'Review feedback on lab draft', offset: -1, course: 0 },
  ].map(({ id, title, offset, course, done = false }) => ({
    id, title, done, source: 'personal', dueAt: Date.parse(dueDate(offset)), subtasks: [],
    doneAt: done ? today.getTime() - 3_600_000 : undefined,
    courseKey: course === undefined ? undefined : `${ORIGIN}|${coursesJson[course].id}`,
    courseName: course === undefined ? undefined : coursesJson[course].name,
  }));
  await setLocal({ tasks, completionLog: Object.fromEntries([-2, -1, 0].map((offset) => [dateKey(day(offset)), offset ? 2 : 1])) });
  await shadowClick(dashboard, '.launcher');
  await shadowWait(dashboard, 'bookie-ui', '.drawer[data-open="true"] .drawer-body', 'Review cell signaling notes');
  await dashboard.mouse.move(30, 730);
  await save(dashboard, '01-dashboard-light.png');
  await dashboard.close();

  await setSync({ settings: { ...settings, darkMode: 'dark' } });
  await setLocal({ whatIf: { [`${ORIGIN}|101`]: { '5001': 20, '41': 93 } } });
  const grades = await open(`${ORIGIN}/courses/101/grades`);
  await shadowClick(grades, '.launcher');
  await shadowClick(grades, '.tab[data-tab="grades"], [role="tab"]#bk-tab-grades');
  await shadowClick(grades, '[aria-label="What-if for BIO 201: Cell Biology"]');
  await shadowWait(grades, 'bookie-ui', '.drawer-body', 'What-if (2 changed)');
  await save(grades, '02-dark-mode-grades.png');
  await grades.close();

  await setSync({ settings: { ...settings, showSidebarLauncher: false } });
  await setLocal({ tasks: tasks.filter(({ id }) => id !== 'study-5') });
  const workspacePage = await open(`${ORIGIN}/popup-background`);
  await expect(workspacePage.locator('bookie-badge')).toHaveCount(3);
  const popupPage = await open(`${base}/popup.html`, { width: 420, height: 560 });
  await expect(popupPage.getByRole('heading', { name: /^Today/ })).toBeInViewport();
  await expect(popupPage.getByText('Review cell signaling notes')).toBeInViewport();
  const popupFrame = await popupPage.screenshot({ animations: 'disabled' });
  await composite([
    { png: await workspacePage.screenshot(), x: 0, y: 0 },
    { png: popupFrame, x: 829, y: 75, floating: true },
  ], '03-popup.png');
  await popupPage.close();
  await workspacePage.close();

  await setSync({ settings: { ...settings, lightThemeId: 'notion-vivid' } });
  await setLocal({
    tasks,
    planner: [
      { start: '10:00', minutes: 60, title: 'Biology review', taskId: 'study-1' },
      { start: '13:30', minutes: 90, title: 'Calculus practice', taskId: 'study-2' },
      { start: '14:00', minutes: 60, title: 'Lab report draft', taskId: 'study-1' },
      { start: '11:00', minutes: 45, title: 'Essay outline', taskId: 'study-3' },
      { start: '14:30', minutes: 60, title: 'Study group', taskId: 'study-4' },
    ].map((block, index) => ({ ...block, id: `block-${index}`, date: dateKey(day(index - weekday)) })),
    pastTerms: [{ id: 'fall', name: 'Previous term', gpa: 3.55, credits: 15 }],
  });
  const week = await open(`${base}/planner.html#week`, { width: 1536, height: 960 });
  await expect(week.locator('.time-block')).toHaveCount(5);
  const weekFrame = await week.screenshot({ clip: { x: 0, y: 0, width: 1536, height: 576 } });
  await week.setViewportSize(viewport);
  await week.goto(`${base}/planner.html#grades`);
  await expect(week.getByText('BIO 201: Cell Biology', { exact: true })).toBeVisible();
  await week.getByLabel('Current grade %').fill('89');
  const header = await week.getByRole('heading', { name: 'Grades & GPA' }).locator('../..').boundingBox();
  const metrics = await week.locator('main section').first().boundingBox();
  const gpa = await week.screenshot({ clip: { x: Math.floor(metrics.x), y: Math.floor(header.y), width: Math.floor(metrics.width), height: Math.ceil(metrics.y + metrics.height - header.y + 1) } });
  const final = await week.getByRole('heading', { name: 'Score needed on the final' }).locator('..').screenshot();
  await composite([
    { png: weekFrame, x: 0, y: 0, width: 1280 },
    { png: gpa, x: 36, y: 524, width: 749 },
    { png: final, x: 806, y: 524, width: 437 },
  ], '04-planner.png', 480);
  await week.close();

  const themes = await open(`${base}/options.html#themes`);
  const preset = themes.getByRole('button', { name: 'Use Pantone Very Peri', exact: true });
  const box = await preset.boundingBox();
  await themes.mouse.move(700, 400);
  await themes.mouse.wheel(0, box.y - 300);
  await themes.waitForTimeout(500);
  await expect(preset).toBeInViewport();
  await themes.keyboard.press('Control+k');
  const palette = themes.getByRole('dialog', { name: 'Bookie command palette' });
  await expect(palette.getByRole('combobox', { name: 'Command' })).toBeFocused();
  await palette.getByRole('combobox', { name: 'Command' }).fill('pantone peri');
  await expect(palette.getByRole('option', { name: /Very Peri/ })).toBeVisible();
  await save(themes, '05-themes-palette.png');
  await themes.close();

  const promo = await context.newPage();
  await promo.setViewportSize({ width: 440, height: 280 });
  const wordmark = `data:image/png;base64,${(await readFile('assets/bookie-wordmark.png')).toString('base64')}`;
  await promo.setContent(`<!doctype html><html lang="en"><meta charset="utf-8">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Parkinsans:wght@600;700;800&display=block">
  <style>
    body{margin:0;width:440px;height:280px;overflow:hidden;position:relative;background:#fff;font-family:Parkinsans,system-ui,sans-serif;font-weight:800;color:#151820}
    .mark{position:absolute;left:-38px;top:8px;width:260px;height:92px}
    h1{position:absolute;left:24px;top:165px;margin:0;font-size:31px;line-height:1.18;letter-spacing:-.8px;white-space:nowrap}
    h1 span{color:${blue}}h1 b{color:#C65815}
    ul{position:absolute;left:24px;top:114px;margin:0;padding:0;list-style:none;display:flex;gap:7px}
    li{padding:7px 11px;border-radius:99px;font-size:14px;font-weight:700;white-space:nowrap}
    .book{position:absolute;right:30px;top:12px;width:72px;height:88px;object-fit:contain;transform:rotate(6deg);filter:drop-shadow(0 6px 8px #15182026)}
  </style><img class="mark" src="${wordmark}" alt="Bookie"><h1>and make <span>Canvas</span><br>totally <b>yours</b></h1><img class="book" src="${logo}" alt="">
  <ul><li style="background:#FFF0C2;color:#6B4A00">Fast</li><li style="background:#DDF3E4;color:#14603A">Lightweight</li><li style="background:#E3E9FD;color:#2743B0">Open source</li><li style="background:#FDE2E4;color:#A51D2D">Free</li></ul></html>`, { waitUntil: 'networkidle' });
  await promo.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
  await save(promo, 'promo-small-440x280.png');
  await promo.close();
} finally {
  await context.close();
}

async function composite(layers, filename, divider) {
  const page = await context.newPage();
  try {
    const data = layers.map(({ png, ...layer }) => ({ ...layer, url: `data:image/png;base64,${png.toString('base64')}` }));
    const image = await page.evaluate(async ({ data, divider, paper }) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 800;
      const ctx = canvas.getContext('2d', { alpha: false });
      ctx.fillStyle = paper;
      ctx.fillRect(0, 0, 1280, 800);
      for (const [index, layer] of data.entries()) {
        const bitmap = new Image();
        bitmap.src = layer.url;
        await bitmap.decode();
        if (layer.floating) {
          ctx.save();
          ctx.shadowColor = '#15182055';
          ctx.shadowBlur = 32;
          ctx.shadowOffsetY = 11;
          ctx.fillStyle = '#fff';
          ctx.fillRect(layer.x, layer.y, bitmap.width, bitmap.height);
          ctx.restore();
        }
        if (divider && index === 1) {
          ctx.fillStyle = '#c3c8d1';
          ctx.fillRect(0, divider, 1280, 1);
        }
        const width = layer.width ?? bitmap.width;
        ctx.drawImage(bitmap, layer.x, layer.y, width, layer.height ?? bitmap.height * (width / bitmap.width));
      }
      return canvas.toDataURL('image/png').split(',')[1];
    }, { data, divider, paper });
    await writeFile(resolve(output, filename), Buffer.from(image, 'base64'));
  } finally {
    await page.close();
  }
}

// The production extension uses closed shadow roots. Query them through Chromium without
// changing how the extension renders or exposing their contents to the mock school page.
async function shadowElement(page, hostName, selector) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { root } = await cdp.send('DOM.getDocument', { depth: 3, pierce: true });
    const find = (node) => node.localName === hostName ? node : node.children?.map(find).find(Boolean);
    const host = find(root);
    if (!host?.shadowRoots?.[0]) return null;
    const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: host.shadowRoots[0].nodeId, selector });
    if (!nodeId) return null;
    const { object } = await cdp.send('DOM.resolveNode', { nodeId });
    const { result } = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId,
      functionDeclaration: 'function () { const box = this.getBoundingClientRect(); return { x: box.x + box.width/2, y: box.y + box.height/2, width: box.width, height: box.height, text: this.textContent }; }',
      returnByValue: true,
    });
    return result.value;
  } finally {
    await cdp.detach();
  }
}

async function shadowClick(page, selector) {
  let target;
  await expect.poll(async () => {
    target = await shadowElement(page, 'bookie-ui', selector);
    return Boolean(target?.width && target.height);
  }, { message: selector }).toBe(true);
  await page.mouse.click(target.x, target.y);
}

async function shadowWait(page, host, selector, content) {
  await expect.poll(async () => (await shadowElement(page, host, selector))?.text).toContain(content);
}

function workspace(grades) {
  const icons = {
    Dashboard: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
    Courses: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H21M6.5 2H21v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/>',
    Calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  };
  const nav = Object.entries(icons).map(([name, svg]) => `<li class="ic-app-header__menu-list-item${name === (grades ? 'Courses' : 'Dashboard') ? ' ic-app-header__menu-list-item--active' : ''}"><a class="ic-app-header__menu-list-link" href="#"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">${svg}</svg>${name}</a></li>`).join('');
  const marks = ['✳', '∿', '◇'];
  const cards = coursesJson.slice(0, 3).map((course, index) => {
    const [code, name] = course.name.split(': ');
    return `<article class="ic-DashboardCard"><div class="ic-DashboardCard__header">
      <div class="ic-DashboardCard__header_hero"><span>${marks[index]}</span><small>${code}</small></div>
      <a class="ic-DashboardCard__link" href="/courses/${course.id}"><div class="ic-DashboardCard__header_content"><h3 class="ic-DashboardCard__header-title"><span>${name}</span></h3><div class="ic-DashboardCard__header-term">Fall 2026</div></div></a>
    </div></article>`;
  }).join('');
  const schedule = `<section class="school-card"><h2>Course activity</h2>${[
    ['BIO 201', 'Lab report 4: Osmosis', 'Due today'],
    ['MATH 221', 'Problem set 7', caption(day(1), { month: 'short', day: 'numeric' })],
    ['HIST 110', 'Reading guide: Trade networks', caption(day(2), { month: 'short', day: 'numeric' })],
  ].map(([code, title, due]) => `<div class="activity"><span>${code}</span><strong>${title}</strong><time>${due}</time></div>`).join('')}</section>`;
  const gradebook = `<div class="course-nav">Home &nbsp;&nbsp; Modules &nbsp;&nbsp; Assignments &nbsp;&nbsp; <strong>Grades</strong></div><h1>Grades</h1>
    <div class="course-result"><div><small>Current grade</small><strong>87.93%</strong></div><span>B+</span></div>
    <table class="ic-Table"><thead><tr><th>Assignment</th><th>Group</th><th>Score</th></tr></thead><tbody>${[
      ['Lab 1: Microscope skills', 'Labs', '18 / 20'], ['Lab 2: Cell structure', 'Labs', '10 / 20'],
      ['Lab 3: Transport', 'Labs', '19 / 20'], ['Quiz 8: Cell signaling', 'Quizzes', '9 / 10'],
      ['Quiz 9: Membranes', 'Quizzes', '8 / 10'], ['Midterm exam', 'Midterm', '84 / 100'],
      ['Lab report 4: Osmosis', 'Labs', '– / 20'], ['Final exam', 'Final exam', '– / 100'],
    ].map(([name, group, score]) => `<tr><td>${name}</td><td>${group}</td><td>${score}</td></tr>`).join('')}</tbody></table>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${grades ? 'Grades' : 'Dashboard'} - Fieldwork College</title><style>
    *{box-sizing:border-box}body{margin:0;background:var(--bk-bg,#f3f3f1);color:var(--bk-text,#151820);font:14px/1.45 system-ui,sans-serif}a{text-decoration:none;color:inherit}
    #application{min-height:100vh}.school-header{display:flex;align-items:center;gap:12px;height:62px;padding:0 26px;background:var(--bk-surface,#fff);border-bottom:1px solid var(--bk-border,#c3c8d1)}
    .school-mark{display:grid;place-content:center;width:34px;height:34px;border-radius:8px;background:var(--bk-accent,#2563eb);color:var(--bk-accent-text,#fff);font-size:17px;font-weight:750}
    .school-header strong{font-size:16px;letter-spacing:-.3px}.school-header small{margin-left:auto;color:var(--bk-muted);font-size:12px}
    .shell{display:grid;grid-template-columns:145px 1fr;min-height:calc(100vh - 62px)}.ic-app-header{background:var(--bk-surface,#fff);padding:21px 12px}
    .ic-app-header ul{margin:0;padding:0;list-style:none}.ic-app-header__menu-list-link{display:flex;align-items:center;gap:8px;padding:11px 8px;border-radius:7px;font-weight:550}.ic-app-header__menu-list-link svg{flex:none}
    .ic-app-header__menu-list-item--active a{background:var(--bk-surface-2);color:var(--bk-accent)}
    .content{width:min(100%,632px);padding:32px 27px}.eyebrow{font-size:12px;color:var(--bk-muted);margin-bottom:3px;font-weight:620}
    h1{font-size:34px;margin:0 0 6px;letter-spacing:-1.05px;line-height:1.1}h2{font-size:16px;margin:0 0 12px;letter-spacing:-.2px}.lede{margin:0 0 29px;color:var(--bk-muted)}
    #DashboardCard_Container{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:13px;margin:14px 0 24px}.ic-DashboardCard{min-width:0;overflow:hidden;background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:12px}.ic-DashboardCard__link{display:block}
    .ic-DashboardCard__header_hero{height:103px;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:0;background:var(--bk-accent,#2563eb);color:#fff}.ic-DashboardCard__header_hero span{font-size:41px;line-height:1;font-weight:300;color:#fff}.ic-DashboardCard__header_hero small{font-size:11px;font-weight:650;letter-spacing:1.1px;color:#fff}
    .ic-DashboardCard__header_content{padding:11px 12px}.ic-DashboardCard__header-title{margin:0 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ic-DashboardCard__header-term{color:var(--bk-muted)}
    .school-card,.course-result,.ic-Table{background:var(--bk-surface);border:1px solid var(--bk-border);border-radius:12px}.school-card{padding:16px}.activity{min-height:53px;border-top:1px solid var(--bk-border);display:grid;grid-template-columns:68px 1fr auto;align-items:center;gap:10px}.activity span,.activity time{font-size:12px;color:var(--bk-muted)}
    .course-nav{border-bottom:1px solid var(--bk-border);margin:0 0 24px;padding-bottom:13px;color:var(--bk-muted)}.course-nav strong{color:var(--bk-accent)}
    .course-result{display:flex;align-items:center;justify-content:space-between;padding:13px 17px;margin:19px 0 20px}.course-result small{display:block;color:var(--bk-muted)}.course-result strong{font-size:29px;letter-spacing:-.7px}.course-result span{background:var(--bk-surface-2);padding:5px 9px;border-radius:6px;color:var(--bk-accent);font-weight:700}
    .ic-Table{border-spacing:0;width:100%;text-align:left;overflow:hidden}.ic-Table :is(td,th){padding:12px 13px;border-bottom:1px solid var(--bk-border)}.ic-Table tbody tr:last-child td{border-bottom:0}.ic-Table :is(td,th):last-child{text-align:right;font-variant-numeric:tabular-nums}.ic-Table td:nth-child(2){color:var(--bk-muted)}
  </style></head><body><div id="application" class="ic-app">
    <header class="school-header"><div class="school-mark">F</div><strong>Fieldwork College</strong><small>Sample workspace</small></header>
    <div class="shell"><nav class="ic-app-header" aria-label="School navigation"><ul>${nav}</ul></nav><main class="content">
      <div class="eyebrow">${grades ? 'BIO 201 · Cell Biology' : 'Fall 2026'}</div>
      ${grades ? gradebook : `<h1>Dashboard</h1><p class="lede">${caption(today, { weekday: 'long', month: 'long', day: 'numeric' })}</p><h2>My courses</h2><div id="DashboardCard_Container">${cards}</div>${schedule}`}
    </main></div></div></body></html>`;
}
