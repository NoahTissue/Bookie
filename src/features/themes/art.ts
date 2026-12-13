import { mix } from './contrast';
import type { ThemeArt } from './types';

/** Where the v-th pixel of an 8×8 Bayer matrix sits, so each level spreads as evenly as it can. */
function bayer(v: number): [number, number] {
  let x = 0;
  let y = 0;
  for (let bit = 0; bit < 6; bit += 2) {
    const d = (v >> bit) & 3;
    x = x * 2 + (d === 1 || d === 2 ? 1 : 0);
    y = y * 2 + (d & 1);
  }
  return [x, y];
}

/** Ordered dithering from each color into the next, top to bottom, in 1px pixels. */
function dither(colors: string[], w: number, h: number): string {
  const band = h / (colors.length - 1);
  return colors.slice(1).map((to, i) => {
    let out = `<path fill="${colors[i]}" d="M0 ${i * band}h${w}v${band}H0z"/>`;
    // One pixel per pattern, each switched on a little further down than the last.
    for (let level = 0; level < 64; level++) {
      const [x, y] = bayer(level);
      const top = Math.round(i * band + (level * band) / 64);
      out += `<pattern id="d${i}_${level}" width="8" height="8" patternUnits="userSpaceOnUse"><path fill="${to}" d="M${x} ${y}h1v1h-1z"/></pattern><path fill="url(#d${i}_${level})" d="M0 ${top}h${w}V${Math.round((i + 1) * band)}H0z"/>`;
    }
    return out;
  }).join('');
}

/** Rows of fine dots that swell until they become the next color. */
function halftone(colors: string[], w: number, h: number): string {
  const band = h / (colors.length - 1);
  const gap = 5;
  return colors.slice(1).map((to, i) => {
    // Starts a little early to cover the sliver under the previous band's last row of dots.
    let out = `<path fill="${colors[i]}" d="M0 ${i * band - (i && 2)}h${w}V${(i + 1) * band}H0z"/>`;
    for (let row = 0, y = i * band; y < (i + 1) * band; row++, y += gap * 0.8) {
      const size = 0.6 + ((y - i * band) / band) * gap * 1.25;
      out += `<path stroke="${to}" stroke-width="${size.toFixed(2)}" stroke-linecap="round" stroke-dasharray="0.1 ${gap - 0.1}" d="M${row % 2 ? -gap / 2 : -gap} ${y.toFixed(1)}h${w + gap * 3}"/>`;
    }
    return out;
  }).join('');
}

/** The colors behind a whole page: washed toward the theme background so text stays readable. */
export const pageArtColors = (art: ThemeArt, bg: string): string[] => art.colors.map((c) => mix(bg, c, 0.3));

/** A CSS `url(…)` for the artwork, drawn at the size it will be shown so pixels and dots stay fine.
 * Colors are validated hex, so nothing needs escaping beyond URI encoding. */
export function artUrl(art: ThemeArt, w: number, h: number, colors: string[] = art.colors): string {
  const body = art.style === 'dither' ? dither(colors, w, h) : halftone(colors, w, h);
  // Film grain over everything: fine gray noise that lightens and darkens the colors beneath.
  const grain = `<filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2"/><feColorMatrix type="matrix" values="3 0 0 0 -1 3 0 0 0 -1 3 0 0 0 -1 0 0 0 0 1"/></filter><rect width="${w}" height="${h}" filter="url(#g)" opacity=".55" style="mix-blend-mode:soft-light"/>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice" shape-rendering="${art.style === 'dither' ? 'crispEdges' : 'geometricPrecision'}">${body}${grain}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
