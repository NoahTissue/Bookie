import { mix } from './contrast';
import type { ThemeArt } from './types';

const W = 480;
const H = 300;
/** 4×4 Bayer order: the pixel that switches on at each of the 16 dither levels. */
const BAYER = '00 22 20 02 11 33 31 13 10 32 30 12 01 23 21 03'.split(' ');
const PX = 3;

/** Ordered dithering from each color into the next, top to bottom. */
function dither(colors: string[]): string {
  const band = H / (colors.length - 1);
  const step = band / 16;
  return colors.slice(1).map((to, i) => {
    let out = `<path fill="${colors[i]}" d="M0 ${i * band}h${W}v${band}H0z"/>`;
    let pixels = '';
    BAYER.forEach(([x, y], level) => {
      pixels += `M${Number(x) * PX} ${Number(y) * PX}h${PX}v${PX}h-${PX}z`;
      out += `<pattern id="d${i}_${level}" width="${4 * PX}" height="${4 * PX}" patternUnits="userSpaceOnUse"><path fill="${to}" d="${pixels}"/></pattern><path fill="url(#d${i}_${level})" d="M0 ${i * band + level * step}h${W}v${step}H0z"/>`;
    });
    return out;
  }).join('');
}

/** Rows of dots that swell until they become the next color. */
function halftone(colors: string[]): string {
  const band = H / (colors.length - 1);
  const gap = 12;
  return colors.slice(1).map((to, i) => {
    let out = `<path fill="${colors[i]}" d="M0 ${i * band}h${W}v${band}H0z"/>`;
    for (let row = 0, y = i * band; y < (i + 1) * band; row++, y += gap * 0.75) {
      const size = 1 + ((y - i * band) / band) * gap * 1.3;
      out += `<path stroke="${to}" stroke-width="${size.toFixed(1)}" stroke-linecap="round" stroke-dasharray="0.1 ${gap - 0.1}" d="M${row % 2 ? -gap / 2 : -gap} ${y}h${W + gap * 3}"/>`;
    }
    return out;
  }).join('');
}

/** The colors behind a whole page: washed toward the theme background so text stays readable. */
export const pageArtColors = (art: ThemeArt, bg: string): string[] => art.colors.map((c) => mix(bg, c, 0.3));

/** A CSS `url(…)` for the artwork. Colors are validated hex, so nothing needs escaping beyond URI encoding. */
export function artUrl(art: ThemeArt, colors: string[] = art.colors): string {
  const body = art.style === 'dither' ? dither(colors) : halftone(colors);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" shape-rendering="${art.style === 'dither' ? 'crispEdges' : 'auto'}">${body}</svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
