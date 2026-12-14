// Store images: white, black type that says plainly what Bookie does, real Canvas screenshots.
// 5 screenshots (1280×800, the store's maximum) plus a spare, the small promo tile (440×280), the marquee (1400×560).
// Everything renders locally: no web fonts, no network.
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

export const SIZE_CLAIM = 'Under 250 KB';

const css = (font) => `
@font-face{font-family:P;src:url(${font}) format("woff2");font-weight:500 800}
*{box-sizing:border-box;margin:0}
body{width:var(--w);height:var(--h);overflow:hidden;background:#fff;color:#111;font-family:P,system-ui,sans-serif;position:relative}
.head{position:absolute;left:64px;top:44px;width:1152px;display:flex;flex-direction:column;gap:14px}
.head .brand{position:static;margin-bottom:10px}
.brand{position:absolute;display:flex;align-items:center;gap:9px;font-weight:650;font-size:20px;letter-spacing:-.01em}
.brand img{width:26px;height:26px}
h1{font-weight:650;letter-spacing:-.02em;line-height:1.12;color:#0A0A0A}
p{font-family:system-ui,"Segoe UI",Roboto,sans-serif;color:#4A4A4F;line-height:1.45}
.win{position:absolute;overflow:hidden;border-radius:12px;border:1px solid #E3E3E6;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.04),0 18px 40px -18px rgba(0,0,0,.16)}
.bar{display:flex;align-items:center;gap:7px;height:30px;padding:0 12px;background:#F4F4F5;border-bottom:1px solid #E3E3E6;font:500 12px system-ui,sans-serif;color:#6B6B70}
.bar i{width:10px;height:10px;border-radius:50%;background:#D9D9DC}
.url{margin-left:12px}
.view{position:relative;height:calc(100% - 30px);overflow:hidden}
.view img{position:absolute;top:0;display:block}
.label{position:absolute;font:600 14px system-ui,sans-serif;color:#111}
.label span{color:#8A8A90;font-weight:500}
`;

/** A browser window showing a raw shot. `zoom` enlarges it from one edge, so the part that matters reads. */
function frame(src, { x, y, w, h, anchor = 'left', zoom = 1, top = 0, left, extra = '' }) {
  const place = left != null ? `left:${-left}px` : anchor === 'right' ? 'right:0' : anchor === 'center' ? `left:${(1 - zoom) * 50}%` : 'left:0';
  return `<div class="win" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px">
<div class="bar"><i></i><i></i><i></i><span class="url">school.instructure.com</span></div>
<div class="view"><img src="${src}" style="width:${zoom * 100}%;${place};top:${-top}px">${extra}</div></div>`;
}

const brand = (a, x = 64, y = 48) => `<div class="brand" style="left:${x}px;top:${y}px"><img src="${a.logo}">Bookie</div>`;

/** Headline and one plain sentence on top, the screenshot underneath. */
function board(a, { title, text, shot, anchor, zoom, top, left }) {
  return `<div class="head">${brand(a).replace(/style="[^"]*"/, '')}
<h1 style="font-size:60px">${title}</h1></div>
${frame(shot, { x: 64, y: 204, w: 1152, h: 560, anchor, zoom, top, left })}`;
}

/** Canvas on the left, the same dashboard with Bookie (Holographic theme) on the right. The split runs through
 * the middle of the second course card; the Bookie half is scaled and shifted so that card, and the row of
 * cards with it, line up exactly across the split (capture.mjs records where each card sits in both shots). */
function hero(a) {
  const W = 1152, H = 452, s = W / 1440;
  const p = a.hero.plain[1], q = a.hero.holo[1];
  const k = p.w / q.w; // Bookie's themed cards are a touch narrower
  const dx = p.x - q.x * k, dy = p.y - q.y * k;
  const seam = Math.round((p.x + p.w / 2) * s);
  const img = (src, width, x, y) => `<img src="${src}" style="position:absolute;width:${width * s}px;left:${x * s}px;top:${y * s}px"></img>`.replace('></img>', '>');
  return `<div class="head">${brand(a).replace(/style="[^"]*"/, '')}
<h1 style="font-size:58px;width:1000px">Bookie makes Canvas look better and work faster.</h1></div>
<div class="label" style="left:64px;top:268px">Canvas</div>
<div class="label" style="left:${64 + seam + 18}px;top:268px">Canvas with Bookie <span>· Holographic theme</span></div>
<div class="win" style="left:64px;top:296px;width:${W}px;height:${H + 30}px">
<div class="bar"><i></i><i></i><i></i><span class="url">school.instructure.com</span></div>
<div class="view">
${img(a.shots.holo, 1440 * k, dx, dy)}
<div style="position:absolute;inset:0;width:${seam}px;overflow:hidden">${img(a.shots.plain, 1440, 0, 0)}</div>
<div style="position:absolute;top:0;bottom:0;left:${seam - 1}px;width:3px;background:#fff;box-shadow:0 0 0 1px rgba(0,0,0,.1)"></div>
<div style="position:absolute;top:50%;left:${seam}px;width:40px;height:40px;margin:-20px 0 0 -20px;border-radius:50%;background:#fff;
box-shadow:0 2px 10px rgba(0,0,0,.25);display:grid;place-items:center;font:700 16px system-ui;color:#111;letter-spacing:4px">‹›</div>
</div></div>`;
}

function promo(a) {
  return `<div class="brand" style="left:28px;top:30px;font-size:30px;gap:11px"><img src="${a.logo}" style="width:36px;height:36px">Bookie</div>
<h1 style="position:absolute;left:28px;top:100px;width:390px;font-size:36px;line-height:1.12">Makes Canvas look better and work faster.</h1>`;
}

function marquee(a) {
  return `${brand(a, 72, 64)}
<h1 style="position:absolute;left:72px;top:150px;width:540px;font-size:60px">Bookie makes Canvas look better and work faster.</h1>
${frame(a.shots.holo, { x: 640, y: 64, w: 696, h: 432 })}`;
}

export const BOARDS = [
  { file: '01-bookie-for-canvas.png', render: hero },
  { file: '02-themes.png', render: (a) => board(a, { title: 'Change how Canvas looks.', text: 'Open the Bookie sidebar on any Canvas page and pick a theme. Light, dark, or matching your computer.', shot: a.shots.themes, anchor: 'right', zoom: 1.3 }) },
  { file: '03-class-search.png', render: (a) => board(a, { title: 'Search everything in your classes.', text: 'Press Ctrl+K on any Canvas page to find files, pages and assignments across your courses.', shot: a.shots.search, anchor: 'center', zoom: 1.2 }) },
  { file: '04-whats-new.png', render: (a) => board(a, { title: 'See what your teachers just added.', text: 'Anything posted since you last looked gets a “New” tag. It also shows up first in Ctrl+K.', shot: a.shots['news-tags'], zoom: 1.75, left: 300, top: 530 }) },
  { file: '05-grades.png', render: (a) => board(a, { title: 'See your grades and what you need.', text: 'Every course grade, an estimated GPA, what-if scores, and the score you need on the final.', shot: a.shots.whatif, anchor: 'right', zoom: 1.3 }) },
  { file: 'extra-peek.png', render: (a) => board(a, { title: 'Preview without leaving the page.', text: 'Hover a link and click Peek, or press Space. The arrow keys move through the module.', shot: a.shots.peek, anchor: 'center', zoom: 1.25 }) },
  { file: 'promo-small-440x280.png', w: 440, h: 280, render: promo },
  { file: 'marquee-1400x560.png', w: 1400, h: 560, render: marquee },
];

export async function renderBoards({ raw, output, logo, dataUrl, only }) {
  const font = `data:font/woff2;base64,${(await readFile('public/parkinsans-latin.woff2')).toString('base64')}`;
  const shots = Object.fromEntries(await Promise.all(['plain', 'holo', 'themes', 'search', 'peek', 'news-tags', 'whatif']
    .map(async (n) => [n, await dataUrl(`${raw}/${n}.png`)])));
  const hero = JSON.parse(await readFile(`${raw}/hero.json`, 'utf8'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    for (const b of BOARDS) {
      if (only?.length && !only.includes(b.file)) continue;
      const w = b.w ?? 1280, h = b.h ?? 800;
      await page.setViewportSize({ width: w, height: h });
      await page.setContent(`<!doctype html><style>${css(font)}</style><body style="--w:${w}px;--h:${h}px">${b.render({ logo, shots, hero })}</body>`);
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(150);
      await page.screenshot({ path: `${output}/${b.file}` });
    }
  } finally {
    await browser.close();
  }
}
