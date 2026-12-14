import { mix } from './contrast';
import type { ThemeArt } from './types';

export const ART_KINDS = ['mesh', 'synth', 'dunes', 'topo', 'cosmos', 'city', 'reef', 'bloom', 'waves', 'peaks', 'confetti'] as const;

/** Softer colors for pages without a frosted content panel, so text stays readable. */
export const pageArtColors = (art: ThemeArt, bg: string): string[] => art.colors.map((c) => mix(bg, c, 0.3));

type Scene = (c: string[], w: number, h: number, rand: () => number) => string;

const rect = (w: number, h: number, fill: string, y = 0) => `<path fill="${fill}" d="M0 ${y}h${w}v${h}H0z"/>`;
const circle = (x: number, y: number, r: number, fill: string, more = '') => `<circle cx="${x | 0}" cy="${y | 0}" r="${r.toFixed(1)}" fill="${fill}"${more}/>`;
const vertical = (id: string, from: string, to: string) => `<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient>`;

/** Big soft pools of light that melt into each other. */
function blobs(colors: string[], w: number, h: number, rand: () => number, strength = 1): string {
  let out = '';
  for (let i = 0; i < 7; i++) {
    const color = colors[i % colors.length];
    out += `<radialGradient id="b${i}"><stop stop-color="${color}" stop-opacity="${strength}"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
      + circle(rand() * w, rand() * h, Math.max(w, h) * (0.25 + rand() * 0.3), `url(#b${i})`);
  }
  return out;
}

function stars(w: number, h: number, rand: () => number, count: number): string {
  let out = '';
  for (let i = 0; i < count; i++) out += circle(rand() * w, rand() * h, rand() ** 4 * 2 + 0.4, '#FFFFFF', ` opacity="${(0.3 + rand() * 0.7).toFixed(2)}"`);
  return out;
}

const SCENES: Record<ThemeArt['kind'], Scene> = {
  mesh: ([base, ...rest], w, h, rand) => rect(w, h, base!) + blobs(rest, w, h, rand),

  // Striped sun sinking into a neon grid.
  synth: ([sky, haze, neon, gold], w, h, rand) => {
    const horizon = h * 0.72;
    const r = h * 0.3;
    const x = w * (0.66 + rand() * 0.1);
    let bars = '';
    for (let i = 0; i < 6; i++) bars += `<path d="M${x - r} ${horizon - r * 0.75 + i * r * 0.14}h${2 * r}v${1 + i * r * 0.016}h-${2 * r}z"/>`;
    let grid = '';
    for (let i = 1; i < 12; i++) grid += `M0 ${horizon + (h - horizon) * (i / 11) ** 2}H${w}`;
    for (let i = -14; i <= 14; i++) grid += `M${w / 2 + i * w * 0.012} ${horizon}L${w / 2 + i * w * 0.14} ${h}`;
    const peaks = (from: number, to: number) => {
      let d = `M${from} ${horizon}`;
      for (let i = 1; i < 8; i++) d += `L${from + ((to - from) * i) / 8} ${horizon - h * (i % 2 ? 0.06 + rand() * 0.14 : 0.02)}`;
      return `<path fill="${sky}" stroke="${neon}" stroke-width="1.5" d="${d}L${to} ${horizon}z"/>`;
    };
    return vertical('s', sky!, haze!) + vertical('o', gold!, neon!) + rect(w, h, 'url(#s)') + stars(w, horizon * 0.7, rand, 70)
      + circle(x, horizon - r * 0.55, r * 1.5, neon!, ' opacity=".18"')
      + `<mask id="m">${rect(w, h, '#fff')}<g fill="#000">${bars}</g></mask>` + circle(x, horizon - r * 0.55, r, 'url(#o)', ' mask="url(#m)"')
      + peaks(0, w * 0.36) + peaks(w * 0.88, w) + rect(w, h - horizon, sky!, horizon)
      + `<path fill="none" stroke="${neon}" stroke-width="1.2" opacity=".8" d="${grid}"/>`;
  },

  // Layered paper-cut dunes under a low moon.
  dunes: ([night, rose, sand, glow], w, h, rand) => {
    const x = w * (0.2 + rand() * 0.6);
    let out = vertical('s', night!, rose!) + rect(w, h, 'url(#s)') + stars(w, h * 0.45, rand, 60)
      + circle(x, h * 0.34, h * 0.24, glow!, ' opacity=".15"') + circle(x, h * 0.34, h * 0.13, glow!);
    for (let i = 0; i < 6; i++) {
      const y = h * (0.5 + i * 0.085);
      const lift = () => (y - h * (0.02 + rand() * 0.16)).toFixed(0);
      const color = mix(sand!, night!, i / 5.5);
      out += `<path fill="${color}" stroke="${glow}" stroke-opacity=".35" d="M0 ${y}C${w * 0.2} ${lift()} ${w * 0.3} ${lift()} ${w * 0.5} ${y}S${w * 0.8} ${lift()} ${w} ${lift()}V${h}H0z"/>`;
    }
    return out;
  },

  // Glowing contour lines, like a survey map of somewhere that doesn't exist.
  topo: ([ink, low, high, mark], w, h, rand) => {
    let out = rect(w, h, ink!) + blobs([low!], w, h, rand, 0.22);
    for (let peak = 0; peak < 3; peak++) {
      const x = rand() * w;
      const y = rand() * h;
      const phase = rand() * 6;
      for (let ring = 1; ring < 17; ring++) {
        let d = '';
        for (let i = 0; i < 48; i++) {
          const a = (i / 48) * Math.PI * 2;
          const r = ring * h * 0.045 * (1 + 0.2 * Math.sin(3 * a + phase + ring * 0.18) + 0.1 * Math.sin(5 * a - phase));
          d += `${i ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(0)} ${(y + r * Math.sin(a)).toFixed(0)}`;
        }
        out += `<path fill="none" stroke="${ring % 5 ? mix(high!, low!, ring / 17) : mark}" stroke-width="${ring % 5 ? 1 : 2}" opacity="${(1 - ring / 20).toFixed(2)}" d="${d}z"/>`;
      }
    }
    return out;
  },

  // Nebula, starfield and one ringed planet.
  cosmos: ([space, violet, flare, ice], w, h, rand) => {
    const x = w * (0.68 + rand() * 0.2);
    const y = h * (0.55 + rand() * 0.2);
    const r = h * 0.14;
    const ring = `<ellipse cx="${x}" cy="${y}" rx="${r * 2}" ry="${r * 0.45}" fill="none" stroke="${ice}" stroke-width="${r * 0.1}" transform="rotate(-18 ${x} ${y})"`;
    return rect(w, h, space!) + blobs([violet!, flare!, violet!], w, h, rand, 0.6) + stars(w, h, rand, 220)
      + vertical('p', ice!, violet!) + ring + ' opacity=".45"/>' + circle(x, y, r, 'url(#p)')
      + ring + ` stroke-dasharray="${r * 4.2} ${r * 20}"/>`;
  },

  // Three rows of towers with their windows still on.
  city: ([night, dusk, neon, warm], w, h, rand) => {
    let out = vertical('s', night!, dusk!) + rect(w, h, 'url(#s)') + stars(w, h * 0.5, rand, 50) + circle(w * (0.15 + rand() * 0.7), h * 0.24, h * 0.09, warm!);
    for (let row = 0; row < 3; row++) {
      const size = h * (0.012 + row * 0.004);
      let lit = '';
      for (let x = -rand() * 20; x < w;) {
        const width = h * (0.07 + rand() * 0.09);
        const top = h * (0.38 + row * 0.16 + rand() * 0.18);
        out += `<path fill="${mix(dusk!, night!, 0.35 + row * 0.3)}" d="M${x.toFixed(0)} ${h}V${top.toFixed(0)}h${width.toFixed(0)}V${h}z"/>`;
        for (let wy = top + size * 2; wy < Math.min(h, top + h * 0.3); wy += size * 2.6) {
          for (let wx = x + size; wx < x + width - size * 1.5; wx += size * 2.2) {
            if (rand() < 0.22) lit += `M${wx.toFixed(0)} ${wy.toFixed(0)}h${size.toFixed(1)}v${(size * 1.3).toFixed(1)}h-${size.toFixed(1)}z`;
          }
        }
        x += width + h * 0.008;
      }
      out += `<path fill="${row === 1 ? neon : warm}" opacity="${0.45 + row * 0.25}" d="${lit}"/>`;
    }
    return out;
  },

  // Sunbeams, bubbles and kelp under the surface.
  reef: ([abyss, water, light, coral], w, h, rand) => {
    let out = vertical('s', water!, abyss!) + vertical('r', light!, water!) + rect(w, h, 'url(#s)');
    for (let i = 0; i < 7; i++) {
      const x = rand() * w;
      const spread = h * (0.05 + rand() * 0.14);
      out += `<path fill="url(#r)" opacity="${(0.1 + rand() * 0.18).toFixed(2)}" d="M${x} 0h${spread * 0.5}L${x + spread - h * 0.25} ${h}h-${spread * 1.6}z"/>`;
    }
    for (let i = 0; i < 40; i++) out += circle(rand() * w, rand() * h, h * (0.004 + rand() ** 3 * 0.022), 'none', ` stroke="${light}" opacity=".55"`);
    for (let i = 0; i < 26; i++) {
      const x = (i / 25) * w + rand() * 20;
      const tall = h * (0.08 + rand() * 0.3);
      const sway = h * 0.06 * (rand() - 0.5) * 2;
      out += `<path fill="none" stroke="${i % 3 ? mix(water!, abyss!, 0.7) : coral}" stroke-width="${h * 0.018}" stroke-linecap="round" d="M${x} ${h}q${sway} -${tall / 2} 0 -${tall}"/>`;
    }
    return out;
  },

  // A snow-capped mountain in blossom season.
  bloom: ([sky, blush, stone, petal], w, h, rand) => {
    const x = w * (0.55 + rand() * 0.2);
    const peak = h * 0.42;
    const slope = (dx: number) => `${x + dx * h} ${peak + Math.abs(dx) * h * 0.62}`;
    let out = vertical('s', sky!, blush!) + rect(w, h, 'url(#s)') + circle(x - h * 0.3, h * 0.3, h * 0.16, petal!, ' opacity=".75"')
      + `<path fill="${stone}" d="M${slope(-1)}L${slope(-0.09)}h${h * 0.18}L${slope(1)}V${h}H${x - h}z"/>`
      + `<path fill="#FFFFFF" d="M${slope(-0.09)}h${h * 0.18}L${slope(0.25)}l-${h * 0.08} -${h * 0.04}l-${h * 0.07} ${h * 0.06}l-${h * 0.08} -${h * 0.06}l-${h * 0.09} ${h * 0.05}L${slope(-0.25)}z"/>`
      + `<path fill="${mix(stone!, sky!, 0.45)}" d="M0 ${h * 0.86}Q${w * 0.3} ${h * 0.74} ${w * 0.6} ${h * 0.88}T${w} ${h * 0.84}V${h}H0z"/>`;
    for (let i = 0; i < 90; i++) {
      const px = rand() * w;
      const py = rand() * h;
      const r = h * (0.006 + rand() * 0.012);
      out += `<ellipse cx="${px | 0}" cy="${py | 0}" rx="${r.toFixed(1)}" ry="${(r * 0.55).toFixed(1)}" fill="${petal}" transform="rotate(${(rand() * 180) | 0} ${px | 0} ${py | 0})"/>`;
    }
    return out;
  },

  // Rolling sea-glass waves under a pale sun.
  waves: ([sky, deep, mid, foam], w, h, rand) => {
    let out = vertical('s', sky!, mix(sky!, mid!, 0.4)) + rect(w, h, 'url(#s)') + circle(w * (0.2 + rand() * 0.6), h * 0.26, h * 0.1, foam!, ' opacity=".9"');
    for (let i = 0; i < 7; i++) {
      const y = h * (0.4 + i * 0.09);
      const amp = h * (0.018 + rand() * 0.022);
      const len = w / (2.5 + rand() * 2);
      const x0 = -rand() * len;
      let d = `M${x0.toFixed(0)} ${y.toFixed(0)}`;
      for (let x = x0; x < w; x += len) d += `q${(len / 4).toFixed(0)} -${(amp * 2).toFixed(0)} ${(len / 2).toFixed(0)} 0t${(len / 2).toFixed(0)} 0`;
      out += `<path fill="${mix(mid!, deep!, i / 6)}" stroke="${foam}" stroke-opacity=".55" stroke-width="2" d="${d}V${h}H${x0.toFixed(0)}z"/>`;
    }
    return out;
  },

  // Ridge after ridge, lit by a sunrise.
  peaks: ([sky, glow, far, near], w, h, rand) => {
    let out = vertical('s', sky!, glow!) + rect(w, h, 'url(#s)') + circle(w * (0.3 + rand() * 0.4), h * 0.48, h * 0.15, '#FFFFFF', ' opacity=".6"');
    for (let i = 0; i < 5; i++) {
      const base = h * (0.46 + i * 0.11);
      const n = 5 + i * 2;
      let d = `M0 ${h}V${base.toFixed(0)}`;
      for (let k = 1; k <= n; k++) d += `L${((w * k) / n).toFixed(0)} ${(base - h * (0.04 + rand() * 0.12) * (k % 2 ? 1 : 0.35)).toFixed(0)}`;
      out += `<path fill="${mix(far!, near!, i / 4)}" d="${d}V${h}z"/>`;
    }
    return out;
  },

  // Party paper: dots, triangles, squiggles and sprinkles.
  confetti: ([paper, ...ink], w, h, rand) => {
    let out = rect(w, h, paper!);
    const s = Math.max(w, h) * 0.014;
    for (let i = 0; i < 90; i++) {
      const x = (rand() * w) | 0;
      const y = (rand() * h) | 0;
      const c = ink[i % ink.length];
      const r = s * (0.6 + rand());
      const t = ` transform="rotate(${(rand() * 360) | 0} ${x} ${y})"`;
      const k = i % 4;
      out += k === 0 ? circle(x, y, r * 0.7, c!)
        : k === 1 ? `<path fill="${c}"${t} d="M${x} ${(y - r).toFixed(0)}l${r.toFixed(0)} ${(r * 1.7).toFixed(0)}h-${(r * 2).toFixed(0)}z"/>`
        : k === 2 ? `<path fill="none" stroke="${c}" stroke-width="${(s * 0.45).toFixed(1)}" stroke-linecap="round"${t} d="M${(x - r * 1.5).toFixed(0)} ${y}q${(r * 0.75).toFixed(0)} -${r.toFixed(0)} ${(r * 1.5).toFixed(0)} 0t${(r * 1.5).toFixed(0)} 0"/>`
        : `<rect x="${x}" y="${y}" width="${(r * 2).toFixed(0)}" height="${(r * 0.6).toFixed(0)}" rx="${(r * 0.3).toFixed(1)}" fill="${c}"${t}/>`;
    }
    return out;
  },
};

/** A CSS `url(…)` for a theme's scene, drawn at the size it will be shown. `seed` varies the
 * composition, so neighboring cards differ. Colors are validated hex, so URI encoding is enough. */
export function artUrl(art: ThemeArt, w: number, h: number, seed = 0, colors: string[] = art.colors): string {
  let state = 7 + seed * 7919;
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
  // A whisper of grain keeps the smooth fades from banding.
  const grain = `<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix type="saturate" values="0"/></filter><path filter="url(#n)" opacity=".16" style="mix-blend-mode:overlay" d="M0 0h${w}v${h}H0z"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice">${SCENES[art.kind](colors, w, h, rand)}${grain}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
