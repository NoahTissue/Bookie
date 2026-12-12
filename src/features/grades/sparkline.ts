/** Tiny inline SVG sparkline. Returns markup; values are numbers only, so it is safe to inline. */
export function sparklinePath(values: number[], width: number, height: number, pad = 2): string {
  if (values.length === 0) return '';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const step = values.length > 1 ? (width - pad * 2) / (values.length - 1) : 0;
  return values
    .map((v, i) => {
      const x = pad + i * step;
      const y = height - pad - ((v - min) / span) * (height - pad * 2);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');
}

export function sparklineSvg(values: number[], opts: { width?: number; height?: number; label?: string } = {}): string {
  const w = opts.width ?? 64;
  const h = opts.height ?? 20;
  if (values.length < 2) return '';
  const d = sparklinePath(values, w, h);
  const last = values[values.length - 1]!;
  const first = values[0]!;
  const trend = last > first ? 'up' : last < first ? 'down' : 'flat';
  const label = (opts.label ?? `Trend ${trend}`).replace(/[<>"&]/g, '');
  return `<svg class="bk-spark bk-spark-${trend}" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
