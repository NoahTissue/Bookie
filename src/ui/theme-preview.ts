import { artUrl } from '../features/themes/art';
import { COURSE_SLOTS } from '../features/themes/course-colors';
import { swatches } from '../features/themes/layout';
import type { Theme } from '../features/themes/types';
import { h } from './h';

/** The same miniature to-do list for Settings and the LMS sidebar. */
export function createThemePreview(theme: Theme): HTMLSpanElement {
  const c = theme.colors;
  const background = theme.art ? `${artUrl(theme.art, 190, 130)} center / cover` : c.bg;
  const colors = swatches(theme);
  const dots = [...colors, ...COURSE_SLOTS.map((s) => s.dot)].slice(0, 2);
  const rows = dots.map((dot, i) =>
    h('span', { style: `display:flex;align-items:center;gap:6px;margin-top:6px;padding-top:6px;border-top:1px solid ${c.border}` },
      h('span', { style: `width:10px;height:10px;flex:none;border-radius:3px;border:1px solid ${c.muted}` }),
      h('span', { style: `height:4px;width:${i ? 35 : 55}%;border-radius:999px;background:${c.muted}` }),
      h('span', { style: `width:6px;height:6px;flex:none;margin-left:auto;border-radius:50%;background:${dot}` })));

  return h('span', { class: 'bk-theme-preview', 'aria-hidden': 'true', style: `display:block;padding:8px;border-radius:6px;background:${background}` },
    h('span', { style: `display:flex;flex-direction:column;padding:6px 8px;border-radius:6px;background:${c.surface}` },
      h('span', { style: 'display:flex;align-items:center;justify-content:space-between' },
        h('span', { style: `font-size:13px;line-height:1;font-weight:600;color:${c.text}` }, 'Aa'),
        h('span', { style: `height:12px;width:24px;border-radius:4px;background:${c.accent}` })),
      rows),
    colors.length ? h('span', { style: 'display:flex;height:16px;margin-top:6px;overflow:hidden;border-radius:4px' },
      colors.map((color) => h('span', { style: `flex:1;background:${color}` }))) : null);
}
