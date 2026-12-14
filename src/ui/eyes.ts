/** The two eyes from the app icon: the Bookie button, and the mark beside the wordmark.
 * The button's eyes have an upper and a lower lid in its color, parked outside each eye. To blink, the button
 * slides them together (shadow-css.ts): the eye vanishes behind them and leaves a lash line. */
export function eyesSvg(ring: string, blink?: { id: string }): string {
  const lid = 'style="fill:var(--bk-accent,#3B63EE)"';
  const eye = (x: number, side: string) => {
    let s = `<circle cx="${x}" cy="13" r="10.4" fill="#fff" stroke="${ring}" stroke-width="2.4"/>`
      + `<circle cx="${x + 3.3}" cy="9.3" r="4.4" fill="#1A1C8F"/><circle cx="${x + 4.8}" cy="7.8" r="1.4" fill="#fff"/>`;
    if (!blink) return s;
    const clip = `${blink.id}-${side}`;
    s += `<clipPath id="${clip}"><circle cx="${x}" cy="13" r="12.2"/></clipPath><g clip-path="url(#${clip})">`
      + `<rect class="bk-lid-lo" x="${x - 13}" y="25.4" width="26" height="24" ${lid}/>`
      + `<g class="bk-lid-up"><path d="M${x - 13} -27.8H${x + 13}V-3.8Q${x} 0.4 ${x - 13} -3.8Z" ${lid}/>`
      + `<path d="M${x - 13} -3.8Q${x} 0.4 ${x + 13} -3.8" stroke="${ring}" stroke-width="2.4" stroke-linecap="round"/></g></g>`;
    return s;
  };
  return `<svg viewBox="0 0 44 26" width="44" height="26" fill="none" aria-hidden="true">${eye(12, 'l')}${eye(32, 'r')}</svg>`;
}

/** Navy rings for the Bookie button (it sits on the accent color), with lids so it can blink. */
export const BUTTON_EYES = eyesSvg('#1A1C8F', { id: 'bk-btn-eye' });
/** Rings in the wordmark's blue, so the eyes read as part of the name. */
export const WORDMARK_EYES = eyesSvg('#476BEE');
