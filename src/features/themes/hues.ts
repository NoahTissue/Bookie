/** Per-feature icon colors (DESIGN.md). Mid tones, so one value reads on light and dark surfaces.
 * pages/styles.css repeats them; a test keeps the two in step. */
export const HUES = {
  today: '#2F7BF6',
  grades: '#059669',
  focus: '#EA580C',
  notes: '#8B5CF6',
  themes: '#D6409F',
  streak: '#B7791F',
} as const;

/** Colors the icons under any element marked `data-f="<feature>"`. */
export const HUE_CSS =
  Object.entries(HUES).map(([f, hue]) => `[data-f="${f}"]{--f:${hue}}`).join('') + '[data-f] .bk-icon{color:var(--f)}';
