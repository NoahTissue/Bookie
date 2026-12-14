// Gzipped size report for the built extension.
// < 192 KiB total JS/CSS/HTML, < 72 KiB for the content script (it loads on every LMS page).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = 'dist/chrome-mv3';
const LIMITS = { total: 192 * 1024, content: 72 * 1024 };
const files = [];
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(js|css|html)$/.test(f)) files.push(p);
  }
})(ROOT);

let total = 0;
let content = 0;
const rows = files.map((p) => {
  const raw = readFileSync(p);
  const gz = gzipSync(raw, { level: 9 }).length;
  total += gz;
  if (p.includes('content-scripts')) content += gz;
  return [relative(ROOT, p).replace(/\\/g, '/'), raw.length, gz];
}).sort((a, b) => b[2] - a[2]);

const kb = (n) => (n / 1024).toFixed(1).padStart(7) + ' KB';
for (const [name, raw, gz] of rows) console.log(`${String(gz).padStart(6)} B gz ${kb(raw)} raw  ${name}`);
console.log(`\nTotal ${total} B gz (limit ${LIMITS.total} B) · content script ${content} B gz (limit ${LIMITS.content} B)`);
if (total >= LIMITS.total || content >= LIMITS.content) {
  console.error('Size budget exceeded.');
  process.exit(1);
}
