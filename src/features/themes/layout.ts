import type { Settings } from '../../core/storage';
import type { Theme } from './types';

/** The Canvas dashboard layout controls, shared by the popup, settings and the sidebar. */
export const LAYOUT_CHOICES = [
  { key: 'gridColumns', label: 'Columns', options: [['auto', 'Auto'], [2, '2'], [3, '3'], [4, '4']] },
  { key: 'cardDensity', label: 'Density', options: [['compact', 'Compact'], ['comfortable', 'Cozy'], ['spacious', 'Roomy']] },
  { key: 'cardColorMode', label: 'Card color', options: [['accent', 'Rich'], ['tinted', 'Tinted'], ['minimal', 'Minimal']] },
] as const satisfies readonly { key: keyof Settings; label: string; options: readonly (readonly [string | number, string])[] }[];

export const LAYOUT_TOGGLES = [
  { key: 'hideCardFooter', label: 'Hide term and card icons', hint: 'Removes the term name and the icon row under each card.' },
  { key: 'hideUngradedCards', label: 'Hide ungraded shells', hint: 'Hides “Ongoing” cards, and cards without a grade once any class has one.' },
] as const;

/** A theme's card colors, for the small color grid in theme pickers. */
export const swatches = (t: Theme): string[] => (t.cardGradients ?? []).slice(0, 5).map(([c]) => c);
