/**
 * Vendor-hosted LMS domains Bookie runs on out of the box. School-hosted domains
 * (canvas.myschool.edu, moodle.myschool.edu …) are granted one origin at a time
 * through the Custom Domain Manager, so nothing broad is requested at install.
 */
export const BUILTIN_MATCHES = [
  'https://*.instructure.com/*',
  'https://*.brightspace.com/*',
  'https://*.d2l.com/*',
  'https://*.blackboard.com/*',
  'https://*.moodlecloud.com/*',
  'https://classroom.google.com/*',
];

export const LMS_SURFACES = 'lms-surfaces.css';

/** Whether `host` is covered by the patterns above (no extra permission needed). */
export function isBuiltInHost(host: string): boolean {
  return BUILTIN_MATCHES.some((m) => {
    const h = m.slice('https://'.length, -'/*'.length);
    return h.startsWith('*.') ? host === h.slice(2) || host.endsWith(h.slice(1)) : host === h;
  });
}
