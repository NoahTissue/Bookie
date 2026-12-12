import type { Platform } from '../core/types';
import { canvasAdapter } from './canvas';
import { blackboardAdapter, brightspaceAdapter, classroomAdapter, moodleAdapter } from './others';
import type { LmsAdapter } from './types';

export const ADAPTERS: Record<Platform, LmsAdapter> = {
  canvas: canvasAdapter,
  brightspace: brightspaceAdapter,
  blackboard: blackboardAdapter,
  moodle: moodleAdapter,
  classroom: classroomAdapter,
};

/** Host-name rules, including the school-hosted conventions (canvas.*.edu, d2l.*.edu, …). */
export function platformFromHost(host: string): Platform | null {
  const h = host.toLowerCase();
  if (h === 'classroom.google.com') return 'classroom';
  if (h.endsWith('.instructure.com') || /^canvas\./.test(h)) return 'canvas';
  if (h.endsWith('.brightspace.com') || h.endsWith('.d2l.com') || /^(d2l|brightspace|elearn)\./.test(h)) return 'brightspace';
  if (h.endsWith('.blackboard.com') || /^(learn|blackboard|bb|bblearn)\./.test(h)) return 'blackboard';
  if (h.endsWith('.moodlecloud.com') || /(^|\.)moodle\./.test(h) || h.startsWith('moodle')) return 'moodle';
  return null;
}

/** Fingerprints for unknown hosts (custom domains set to auto). Cheap: a few selector checks. */
export function platformFromDom(doc: Document): Platform | null {
  const html = doc.documentElement;
  if (doc.querySelector('#application.ic-app, link[href*="instructure"], meta[name="apple-itunes-app"][content*="480883488"]'))
    return 'canvas';
  if (doc.querySelector('d2l-navigation, script[src*="d2l"], html[data-app-version][data-cdn]') || html.hasAttribute('data-lang-default'))
    return 'brightspace';
  if (doc.querySelector('#globalNavPageNavArea, bb-base-layout, [ng-app="bb"], link[href*="/ultra/"]')) return 'blackboard';
  if (doc.body?.id?.startsWith('page-') && doc.querySelector('[data-region="drawer"], #page-wrapper, link[href*="/theme/"]'))
    return 'moodle';
  return null;
}

export function detectPlatform(url: URL, doc: Document, override?: Platform): Platform | null {
  return override ?? platformFromHost(url.hostname) ?? platformFromDom(doc);
}
