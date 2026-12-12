/** `planner.html#grades/<course>` opens the final-score calculator filled in for that course. */
export const whatIfHash = (courseKey: string) => `grades/${encodeURIComponent(courseKey)}`;

export function courseFromHash(hash: string): string | null {
  const part = hash.replace(/^#/, '').split('/')[1];
  if (!part) return null;
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}
