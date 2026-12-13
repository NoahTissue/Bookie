import { browser } from 'wxt/browser';
import type { Platform } from './types';
import { customDomainsItem, type CustomDomain } from './storage';

/** Normalizes user input ("lms.myschool.edu", "https://lms.myschool.edu/login") to an origin. */
export function normalizeOrigin(input: string): string | null {
  let s = input.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || u.username || u.password || !/^[a-z0-9.-]+$/i.test(u.hostname) || !u.hostname.includes('.')) return null;
    return u.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function originPattern(origin: string): string {
  return `${origin}/*`;
}

export const CUSTOM_SCRIPT_ID = 'bookie-custom-';

/**
 * Asks Chrome for exactly one origin. Must be called from a user gesture
 * (a click in the options page or popup).
 */
export async function addCustomDomain(input: string, platform: Platform | 'auto'): Promise<CustomDomain> {
  const origin = normalizeOrigin(input);
  if (!origin) throw new Error('Enter an HTTPS school address like https://lms.myschool.edu.');
  // Request first, synchronously inside the click, so Chrome shows its prompt.
  const request = browser.permissions.request({ origins: [originPattern(origin)] });
  // Save before awaiting: a popup can close while Chrome's prompt is open, and the
  // background registers the script on permissions.onAdded using this list.
  const list = await customDomainsItem.getValue();
  await customDomainsItem.setValue([...list.filter((d) => d.origin !== origin), { origin, platform }]);
  if (!(await request)) {
    await customDomainsItem.setValue(list.filter((d) => d.origin !== origin));
    throw new Error(`Chrome didn’t grant access to ${origin}. Try again and choose Allow.`);
  }
  return { origin, platform };
}

export async function removeCustomDomain(origin: string): Promise<void> {
  const list = await customDomainsItem.getValue();
  await customDomainsItem.setValue(list.filter((d) => d.origin !== origin));
  await browser.permissions.remove({ origins: [originPattern(origin)] }).catch(() => false);
}

let registering: Promise<unknown> = Promise.resolve();

/** Background: make registered content scripts match the granted custom domains. Runs one at a
 * time: permissions.onAdded and the storage watch fire together and would otherwise register
 * the same id twice. */
export function syncRegisteredScripts(scriptFile: string, styleFile?: string, platformStyles?: string): Promise<void> {
  const run = registering.then(() => registerScripts(scriptFile, styleFile, platformStyles));
  registering = run.catch(() => undefined);
  return run;
}

async function registerScripts(scriptFile: string, styleFile?: string, platformStyles?: string): Promise<void> {
  const list = await customDomainsItem.getValue();
  const granted: CustomDomain[] = [];
  for (const d of list) {
    if (normalizeOrigin(d.origin) === d.origin && await browser.permissions.contains({ origins: [originPattern(d.origin)] })) granted.push(d);
  }
  const existing = await browser.scripting.getRegisteredContentScripts();
  const ours = existing.filter((s) => s.id.startsWith(CUSTOM_SCRIPT_ID)).map((s) => s.id);
  if (ours.length) await browser.scripting.unregisterContentScripts({ ids: ours });
  if (!granted.length) return;
  const scripts: Parameters<typeof browser.scripting.registerContentScripts>[0] = [
    {
      id: `${CUSTOM_SCRIPT_ID}all`,
      matches: granted.map((d) => originPattern(d.origin)),
      js: [scriptFile],
      css: platformStyles ? [platformStyles] : undefined,
      runAt: 'document_start',
      persistAcrossSessions: true,
    },
  ];
  if (styleFile) scripts.push({
    id: `${CUSTOM_SCRIPT_ID}calendar`,
    matches: granted.map(({ origin }) => `${origin}/calendar*`),
    css: [styleFile],
    runAt: 'document_start',
    persistAcrossSessions: true,
  });
  await browser.scripting.registerContentScripts(scripts);
}
