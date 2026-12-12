// System font stacks only: Bookie never downloads fonts.
export const FONT_STACKS: Record<string, { label: string; stack: string }> = {
  system: {
    label: 'System',
    stack: 'system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  },
  humanist: {
    label: 'Humanist',
    stack: 'Seravek, "Gill Sans Nova", Ubuntu, Calibri, "DejaVu Sans", source-sans-pro, sans-serif',
  },
  geometric: {
    label: 'Geometric',
    stack: 'Avenir, Montserrat, Corbel, "URW Gothic", source-sans-pro, sans-serif',
  },
  serif: {
    label: 'Book serif',
    stack: 'Charter, "Bitstream Charter", "Sitka Text", Cambria, Georgia, serif',
  },
  rounded: {
    label: 'Rounded',
    stack: 'ui-rounded, "Hiragino Maru Gothic ProN", Quicksand, Comfortaa, Manjari, "Arial Rounded MT", Calibri, sans-serif',
  },
  mono: {
    label: 'Monospace',
    stack: 'ui-monospace, "Cascadia Code", "Source Code Pro", Menlo, Consolas, "DejaVu Sans Mono", monospace',
  },
  dyslexic: {
    label: 'Readable (wide)',
    stack: '"Atkinson Hyperlegible", Verdana, Tahoma, "DejaVu Sans", sans-serif',
  },
};

/** A custom installed family the user typed. Only letters, digits, spaces and hyphens survive,
 * so the value can be placed in CSS without escaping concerns. */
export function sanitizeFamily(name: string): string {
  return name.replace(/[^\p{L}\p{N} \-]/gu, '').trim().slice(0, 60);
}

export function fontStack(font: string): string {
  const known = FONT_STACKS[font];
  if (known) return known.stack;
  const fam = sanitizeFamily(font.replace(/^custom:/, ''));
  return fam ? `"${fam}", ${FONT_STACKS.system!.stack}` : FONT_STACKS.system!.stack;
}
