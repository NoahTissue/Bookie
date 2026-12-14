import { getJson } from '../../adapters/http';
import { classIndexItem, newItemsItem, type ClassItem } from '../../core/storage';
import { trackNew } from '../news/whats-new';

/** Canvas shapes (subset) for a class's contents. */
export interface CanvasModuleItem {
  id: number | string;
  title?: string;
  type?: string;
  html_url?: string;
  content_id?: number | string;
  page_url?: string;
  external_url?: string;
}
export interface CanvasModule { id: number | string; name?: string; items?: CanvasModuleItem[] }

const KIND: Record<string, ClassItem['kind']> = {
  Page: 'page', File: 'file', Assignment: 'assignment', Discussion: 'discussion', Quiz: 'quiz', ExternalUrl: 'link', ExternalTool: 'tool',
};

export interface CanvasAssignment {
  id: number | string;
  name?: string;
  is_quiz_assignment?: boolean;
  quiz_id?: number | string;
  discussion_topic?: { id: number | string };
}
export interface CanvasTopic { id: number | string; title?: string }

/** Module items, then Discussions, Announcements, Quizzes, Assignments, Pages and Files that weren't
 * already in a module. A graded discussion or a quiz is one result, not two. Pure. */
export function buildClassIndex(origin: string, courseId: string, parts: {
  modules?: CanvasModule[];
  pages?: { url?: string; title?: string }[];
  files?: { id: number | string; display_name?: string }[];
  assignments?: CanvasAssignment[];
  discussions?: CanvasTopic[];
  announcements?: CanvasTopic[];
  quizzes?: CanvasTopic[];
}): ClassItem[] {
  const base = `${origin}/courses/${courseId}`;
  const out = new Map<string, ClassItem>();
  const add = (item: ClassItem) => { if (item.title && !out.has(item.id)) out.set(item.id, item); };
  for (const m of parts.modules ?? []) {
    for (const it of m.items ?? []) {
      const kind = KIND[it.type ?? ''];
      if (!kind) continue; // sub-headers
      const key = kind === 'page' ? it.page_url : kind === 'link' || kind === 'tool' ? it.id : it.content_id;
      add({ id: `${kind}:${key ?? it.id}`, title: (it.title ?? '').trim(), kind, url: it.html_url ?? `${base}/modules/items/${it.id}`, module: m.name?.trim() });
    }
  }
  for (const d of parts.discussions ?? []) add({ id: `discussion:${d.id}`, title: (d.title ?? '').trim(), kind: 'discussion', url: `${base}/discussion_topics/${d.id}`, module: 'Discussions' });
  for (const d of parts.announcements ?? []) add({ id: `discussion:${d.id}`, title: (d.title ?? '').trim(), kind: 'discussion', url: `${base}/discussion_topics/${d.id}`, module: 'Announcements' });
  for (const q of parts.quizzes ?? []) add({ id: `quiz:${q.id}`, title: (q.title ?? '').trim(), kind: 'quiz', url: `${base}/quizzes/${q.id}`, module: 'Quizzes' });
  for (const a of parts.assignments ?? []) {
    const title = (a.name ?? '').trim();
    if (a.discussion_topic?.id != null) add({ id: `discussion:${a.discussion_topic.id}`, title, kind: 'discussion', url: `${base}/discussion_topics/${a.discussion_topic.id}`, module: 'Discussions' });
    else if (a.is_quiz_assignment && a.quiz_id != null) add({ id: `quiz:${a.quiz_id}`, title, kind: 'quiz', url: `${base}/quizzes/${a.quiz_id}`, module: 'Quizzes' });
    else add({ id: `${a.is_quiz_assignment ? 'quiz' : 'assignment'}:${a.id}`, title, kind: a.is_quiz_assignment ? 'quiz' : 'assignment', url: `${base}/assignments/${a.id}`, module: 'Assignments' });
  }
  for (const p of parts.pages ?? []) if (p.url) add({ id: `page:${p.url}`, title: (p.title ?? '').trim(), kind: 'page', url: `${base}/pages/${p.url}` });
  for (const f of parts.files ?? []) add({ id: `file:${f.id}`, title: (f.display_name ?? '').trim(), kind: 'file', url: `${base}/files/${f.id}` });
  return [...out.values()].slice(0, 1200);
}

const FRESH_MS = 30 * 60_000;
const inflight = new Map<string, Promise<ClassItem[]>>();

/** A class's contents, from cache when fresh. Read-only GETs; any section the student can't
 * see (Files or Pages turned off) is simply skipped. */
export function loadClassIndex(origin: string, courseId: string, force = false): Promise<ClassItem[]> {
  const key = `${origin}|${courseId}`;
  const running = inflight.get(key);
  if (running) return running;
  const job = (async () => {
    const cached = (await classIndexItem.getValue())[key];
    if (cached && !force && Date.now() - cached.at < FRESH_MS) return cached.items;
    const get = <T>(path: string, maxPages = 3) => getJson<T>(origin, `/api/v1/courses/${courseId}/${path}`, { maxPages }).catch(() => undefined);
    const [modules, pages, files, assignments, discussions, announcements, quizzes] = await Promise.all([
      get<CanvasModule[]>('modules?include[]=items&per_page=50', 5),
      get<{ url?: string; title?: string }[]>('pages?per_page=100&sort=updated_at'),
      get<{ id: number; display_name?: string }[]>('files?per_page=100&sort=updated_at&order=desc'),
      get<CanvasAssignment[]>('assignments?per_page=100&order_by=due_at'),
      get<CanvasTopic[]>('discussion_topics?per_page=100&order_by=recent_activity'),
      get<CanvasTopic[]>('discussion_topics?only_announcements=true&per_page=50', 1),
      get<CanvasTopic[]>('quizzes?per_page=100'),
    ]);
    const list = <T>(v: T[] | undefined) => (Array.isArray(v) ? v : []);
    const items = buildClassIndex(origin, courseId, { modules: list(modules), pages: list(pages), files: list(files), assignments: list(assignments),
      discussions: list(discussions), announcements: list(announcements), quizzes: list(quizzes) });
    const all = await classIndexItem.getValue();
    // Keep the 16 most recently indexed classes.
    const keep = Object.entries({ ...all, [key]: { at: Date.now(), items } }).sort((a, b) => b[1].at - a[1].at).slice(0, 16);
    await classIndexItem.setValue(Object.fromEntries(keep));
    // What's New: a read that found nothing (Canvas hiccup) must not reset what was seen.
    if (items.length) {
      const seen = await newItemsItem.getValue();
      const kept = new Set(keep.map(([k]) => k));
      await newItemsItem.setValue(Object.fromEntries([...Object.entries(seen).filter(([k]) => kept.has(k) && k !== key), [key, trackNew(seen[key], items, Date.now())]]));
    }
    return items;
  })().finally(() => inflight.delete(key));
  inflight.set(key, job);
  return job;
}
