import { artUrl } from '../../features/themes/art';
import { storage } from '#imports';
import { useEffect, useState } from 'preact/hooks';
import { imageKey } from '../../core/storage';
import { auditColors, mix, readableOn } from '../../features/themes/contrast';
import { themeVars } from '../../features/themes/css';
import { FONT_STACKS, fontStack, sanitizeFamily } from '../../features/themes/fonts';
import { safeImageUrl } from '../../features/themes/serialize';
import type { Theme, ThemeColors } from '../../features/themes/types';
import { Field, Icon, SwatchGrid } from '../components';
import { PageHeader } from '../Layout';

const COLOR_LABELS: [keyof ThemeColors, string][] = [
  ['bg', 'Page background'], ['surface', 'Cards'], ['surface2', 'Inputs and hover'], ['border', 'Borders'],
  ['text', 'Text'], ['muted', 'Secondary text'], ['accent', 'Accent'], ['accentText', 'Text on accent'],
  ['highlight', 'Today highlight'], ['danger', 'Overdue'], ['success', 'Done'],
];

/** Downscale an uploaded image to ≤1600px JPEG so it fits comfortably in local storage. */
async function compressImage(file: File): Promise<string> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = new OffscreenCanvas(Math.round(bmp.width * scale), Math.round(bmp.height * scale));
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.82 });
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export function ThemeEditor({ initial, onSave, onCancel }: { initial: Theme; onSave: (t: Theme) => Promise<void>; onCancel: () => void }) {
  const [t, setT] = useState<Theme>(initial);
  const [bgUrl, setBgUrl] = useState(initial.background?.src.startsWith('https:') ? initial.background.src : '');
  const [preview, setPreview] = useState<string | null>(null);
  const [customFont, setCustomFont] = useState(t.font.startsWith('custom:') ? t.font.slice(7) : '');
  const [error, setError] = useState('');
  const issues = auditColors(t.colors);

  useEffect(() => {
    const src = t.background?.src;
    if (!src) return setPreview(null);
    if (src.startsWith('https:')) return setPreview(src);
    void storage.getItem<string>(imageKey(src.slice(4))).then((d) => setPreview(d ?? null));
  }, [t.background?.src]);

  const color = (k: keyof ThemeColors, v: string) => setT({ ...t, colors: { ...t.colors, [k]: v.toUpperCase() } });
  const bg = t.background ?? { src: '', brightness: 100, blur: 0, dim: 30 };
  const setBg = (patch: Partial<typeof bg>) => setT({ ...t, background: { ...bg, ...patch } });

  return (
    <>
      <PageHeader title={initial.builtIn ? `Remix ${initial.name}` : 'Edit theme'} actions={
        <div class="flex gap-2">
          <button type="button" class="btn" data-variant="outline" onClick={onCancel}>Cancel</button>
          <button type="button" class="btn" onClick={async () => {
            const toSave = { ...t, name: t.name.trim() || 'My theme', builtIn: undefined };
            if (toSave.background && !toSave.background.src) delete toSave.background;
            await onSave(toSave);
          }}>Save and use</button>
        </div>
      } />
      <div class="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div class="flex flex-col gap-4">
          <section class="card gap-3 p-5">
            <div class="grid gap-3 sm:grid-cols-[1fr_160px]">
              <Field label="Name"><input class="input" value={t.name} maxLength={40} onInput={(e) => setT({ ...t, name: (e.target as HTMLInputElement).value })} /></Field>
              <Field label="Mode">
                <select class="select" value={t.mode} onChange={(e) => setT({ ...t, mode: (e.target as HTMLSelectElement).value as Theme['mode'] })}>
                  <option value="light">Light</option><option value="dark">Dark</option>
                </select>
              </Field>
            </div>
            <div class="grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
              {COLOR_LABELS.map(([k, label]) => (
                <label key={k} class="flex items-center gap-2">
                  <input type="color" class="size-8 shrink-0 cursor-pointer rounded-md border border-bk-border bg-transparent p-0.5" value={t.colors[k]} onInput={(e) => color(k, (e.target as HTMLInputElement).value)} aria-label={label} />
                  <span class="flex flex-col"><span class="text-xs font-medium">{label}</span><span class="font-mono text-[11px] text-bk-muted">{t.colors[k]}</span></span>
                </label>
              ))}
            </div>
            <button type="button" class="btn w-fit" data-variant="ghost" data-size="sm" onClick={() => setT({ ...t, colors: { ...t.colors, accentText: readableOn(t.colors.accent), surface2: mix(t.colors.surface, t.colors.text, t.mode === 'dark' ? 0.06 : 0.04) } })}>
              Fix accent text and inputs automatically
            </button>
            {issues.length ? (
              <div class="rounded-md border border-bk-danger p-3 text-xs" role="status">
                <strong class="text-bk-danger">Some text may be hard to read:</strong>
                <ul class="mt-1 list-disc pl-5">{issues.map((i) => <li key={i.pair} class="tabular-nums">{i.pair}: {i.ratio.toFixed(2)}:1 (needs {i.min}:1)</li>)}</ul>
              </div>
            ) : <p class="flex items-center gap-1 text-xs text-bk-success"><Icon name="circle-check" size={14} />All text meets WCAG AA contrast.</p>}
          </section>

          <section class="card gap-3 p-5">
            <h2 class="text-base">Type and shape</h2>
            <div class="grid gap-3 sm:grid-cols-2">
              <Field label="Font" hint="Bookie uses fonts already on your computer; nothing is downloaded.">
                <select class="select" value={t.font.startsWith('custom:') ? 'custom' : t.font} onChange={(e) => {
                  const v = (e.target as HTMLSelectElement).value;
                  setT({ ...t, font: v === 'custom' ? `custom:${customFont || 'Inter'}` : v });
                }}>
                  {Object.entries(FONT_STACKS).map(([k, f]) => <option key={k} value={k}>{f.label}</option>)}
                  <option value="custom">Another installed font…</option>
                </select>
              </Field>
              {t.font.startsWith('custom:') ? (
                <Field label="Font name"><input class="input" value={customFont} placeholder="Inter" onInput={(e) => {
                  const v = sanitizeFamily((e.target as HTMLInputElement).value);
                  setCustomFont(v);
                  setT({ ...t, font: `custom:${v}` });
                }} /></Field>
              ) : null}
              <Field label={`Corner radius: ${t.radius}px`}>
                <input type="range" min="0" max="20" value={t.radius} onInput={(e) => setT({ ...t, radius: Number((e.target as HTMLInputElement).value) })} />
              </Field>
            </div>
          </section>

          <section class="card gap-3 p-5">
            <h2 class="text-base">Background image</h2>
            <div class="flex flex-wrap gap-2">
              <input class="input min-w-[240px] flex-1" placeholder="https://images.example.com/desk.jpg" aria-label="Image URL" value={bgUrl} onInput={(e) => setBgUrl((e.target as HTMLInputElement).value)} />
              <button type="button" class="btn" data-variant="outline" onClick={() => {
                const safe = safeImageUrl(bgUrl.trim());
                if (!safe || !safe.startsWith('https:')) return setError('Use an https:// image link.');
                setError('');
                setBg({ src: safe });
              }}>Use link</button>
              <label class="btn cursor-pointer" data-variant="outline"><Icon name="image" size={14} />Upload
                <input type="file" accept="image/*" class="sr-only" onChange={async (e) => {
                  const f = (e.target as HTMLInputElement).files?.[0];
                  if (!f) return;
                  try {
                    const data = await compressImage(f);
                    await storage.setItem(imageKey(t.id), data);
                    setError('');
                    setBg({ src: `img:${t.id}` });
                  } catch {
                    setError('That file couldn’t be read as an image.');
                  }
                }} />
              </label>
              {t.background?.src ? <button type="button" class="btn" data-variant="ghost" onClick={() => { const { background: _, ...rest } = t; setT(rest); }}>Remove</button> : null}
            </div>
            {error ? <p class="text-xs text-bk-danger">{error}</p> : null}
            {t.background?.src ? (
              <div class="grid gap-3 sm:grid-cols-3">
                <Field label={`Brightness ${bg.brightness}%`}><input type="range" min="20" max="160" value={bg.brightness} onInput={(e) => setBg({ brightness: Number((e.target as HTMLInputElement).value) })} /></Field>
                <Field label={`Blur ${bg.blur}px`}><input type="range" min="0" max="24" value={bg.blur} onInput={(e) => setBg({ blur: Number((e.target as HTMLInputElement).value) })} /></Field>
                <Field label={`Dimmer ${bg.dim}%`}><input type="range" min="0" max="90" value={bg.dim} onInput={(e) => setBg({ dim: Number((e.target as HTMLInputElement).value) })} /></Field>
              </div>
            ) : null}
          </section>

          <section class="card gap-3 p-5">
            <h2 class="text-base">Course card colors</h2>
            <p class="text-bk-muted">Gradients cycle across LMS dashboard cards. Courses you gave a color keep it.</p>
            <SwatchGrid theme={t} />
            <ul class="flex flex-wrap gap-2">
              {(t.cardGradients ?? []).map(([a, b], i) => (
                <li key={i} class="flex items-center gap-1 rounded-md border border-bk-border p-1">
                  <span class="h-6 w-14 rounded-sm" style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />
                  <input type="color" aria-label="Start color" value={a} class="size-6 cursor-pointer bg-transparent" onInput={(e) => setT({ ...t, cardGradients: t.cardGradients!.map((g, j) => (j === i ? [(e.target as HTMLInputElement).value.toUpperCase(), g[1]] : g)) })} />
                  <input type="color" aria-label="End color" value={b} class="size-6 cursor-pointer bg-transparent" onInput={(e) => setT({ ...t, cardGradients: t.cardGradients!.map((g, j) => (j === i ? [g[0], (e.target as HTMLInputElement).value.toUpperCase()] : g)) })} />
                  <button type="button" class="btn" data-variant="ghost" data-size="icon-xs" aria-label="Remove gradient" onClick={() => setT({ ...t, cardGradients: t.cardGradients!.filter((_, j) => j !== i) })}><Icon name="x" size={12} /></button>
                </li>
              ))}
              <li><button type="button" class="btn" data-variant="outline" data-size="sm" onClick={() => setT({ ...t, cardGradients: [...(t.cardGradients ?? []), [t.colors.accent, mix(t.colors.accent, '#FFFFFF', 0.35)]] })}><Icon name="plus" size={14} />Add gradient</button></li>
            </ul>
          </section>
        </div>

        <aside class="lg:sticky lg:top-8 lg:self-start" aria-label="Preview">
          <ThemePreview theme={t} image={preview} />
        </aside>
      </div>
    </>
  );
}

function ThemePreview({ theme: t, image }: { theme: Theme; image: string | null }) {
  const c = t.colors;
  const r = `${t.radius}px`;
  const bg = t.background;
  return (
    <div class="relative overflow-hidden rounded-card border border-bk-border" style={{ background: t.art ? `${artUrl(t.art, 360, 420)} center / cover` : c.bg, color: c.text, fontFamily: fontStack(t.font), fontSize: 13 }}>
      {image && bg ? (
        <>
          <div class="absolute -inset-6" style={{ background: `url("${image.replace(/"/g, '')}") center/cover`, filter: `brightness(${bg.brightness}%) blur(${bg.blur}px)` }} />
          <div class="absolute inset-0" style={{ background: `color-mix(in srgb, ${c.bg} ${bg.dim}%, transparent)` }} />
        </>
      ) : null}
      <div class="relative flex flex-col gap-3 p-4">
        <div class="flex items-center gap-2 self-start rounded-md px-2 py-1 font-semibold" style={{ background: c.surface }}>
          <span style={{ color: c.accent }}>■</span>{t.name || 'Preview'}
        </div>
        <div class="flex gap-2">
          {(t.cardGradients?.length ? t.cardGradients : [[c.accent, c.accent]]).slice(0, 3).map(([a, b], i) => (
            <div key={i} class="h-12 flex-1" style={{ borderRadius: r, background: `linear-gradient(135deg, ${a}, ${b})` }} />
          ))}
        </div>
        <div class="flex flex-col gap-1.5 p-3" style={{ background: c.surface, border: `1px solid ${c.border}`, borderRadius: `calc(${r} + 4px)` }}>
          <strong>Lab report 4</strong>
          <span style={{ color: c.muted }} class="text-xs">BIO 201 · due tomorrow</span>
          <span class="text-xs" style={{ color: c.danger }}>Problem set 6 is overdue</span>
          <span class="text-xs" style={{ color: c.success }}>Quiz 9 done</span>
          <input readOnly value="Search…" class="h-8 px-2 text-xs" style={{ background: c.surface2, border: `1px solid ${c.border}`, borderRadius: r, color: c.muted }} />
          <div class="flex items-center gap-2">
            <button type="button" class="h-8 px-3 text-xs font-medium" style={{ background: c.accent, color: c.accentText, borderRadius: r }}>Start focus</button>
            <span class="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ background: c.highlight, color: themeVars(t)['--bk-highlight-text'] }}>4-day streak</span>
          </div>
        </div>
      </div>
    </div>
  );
}
