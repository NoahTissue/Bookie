import { mix } from './contrast';
import type { ThemeArt } from './types';

/** The colors behind a whole page: washed toward the theme background so text stays readable. */
export const pageArtColors = (art: ThemeArt, bg: string): string[] => art.colors.map((c) => mix(bg, c, 0.3));

/** A CSS `url(…)` for a smooth top-to-bottom gradient with soft film grain, drawn at the size it
 * will be shown so the grain never stretches. Colors are validated hex, so URI encoding is enough. */
export function artUrl(art: ThemeArt, w: number, h: number, colors: string[] = art.colors): string {
  const stops = colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('');
  // Low frequency, one octave and a slight blur give large, soft grain; the matrix turns it gray and adds contrast.
  const grain = '<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".35" numOctaves="1"/><feGaussianBlur stdDeviation=".8"/><feColorMatrix type="matrix" values="2.6 0 0 0 -.8 2.6 0 0 0 -.8 2.6 0 0 0 -.8 0 0 0 0 1"/></filter>';
  const size = `width="${w}" height="${h}"`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid slice"><linearGradient id="g" x2="0" y2="1">${stops}</linearGradient>${grain}<rect ${size} fill="url(#g)"/><rect ${size} filter="url(#n)" opacity=".4" style="mix-blend-mode:soft-light"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
