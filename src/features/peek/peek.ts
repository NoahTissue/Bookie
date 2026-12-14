import { getJson } from '../../adapters/http';
import type { CanvasModuleItem } from '../search/class-index';

/** Something Peek can show: a module item, page, assignment, discussion or file. */
export interface PeekTarget { courseId: string; kind: 'item' | 'page' | 'assignment' | 'discussion' | 'file'; id: string }

const PATTERN = /^\/courses\/(\d+)\/(modules\/items|pages|assignments|discussion_topics|announcements|files)\/([^/?#]+)(?:\/(?:download|preview))?\/?$/;
const KIND = { 'modules/items': 'item', pages: 'page', assignments: 'assignment', discussion_topics: 'discussion', announcements: 'discussion', files: 'file' } as const;

/** Reads a Canvas link. Quizzes (and anything else) are never peeked. Pure. */
export function peekTarget(href: string, origin: string): PeekTarget | null {
  let u: URL;
  try {
    u = new URL(href, origin);
  } catch {
    return null;
  }
  if (u.origin !== origin) return null;
  const m = PATTERN.exec(u.pathname);
  if (!m) return null;
  const kind = KIND[m[2] as keyof typeof KIND];
  const id = decodeURIComponent(m[3]!);
  // Numeric ids everywhere except page slugs; "syllabus" and friends are index pages.
  if (kind !== 'page' && !/^\d+$/.test(id)) return null;
  return { courseId: m[1]!, kind, id };
}

export interface PeekDoc {
  kind: 'page' | 'assignment' | 'discussion' | 'file' | 'quiz' | 'link' | 'tool';
  title: string;
  /** Canvas HTML, untrusted: run it through `sanitize`. */
  html?: string;
  meta: string[];
  /** Where "Open" goes. */
  url: string;
  image?: string;
  download?: string;
  prev?: string;
  next?: string;
}

interface Sequence { items?: { prev?: CanvasModuleItem | null; current?: CanvasModuleItem | null; next?: CanvasModuleItem | null }[] }

const when = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
const size = (n?: number) => (!n ? null : n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

/** Fetches what a target points at. Read-only GETs on the school's own origin. */
export async function loadPeek(origin: string, t: PeekTarget, signal?: AbortSignal): Promise<PeekDoc> {
  const api = (path: string) => getJson<any>(origin, `/api/v1/courses/${t.courseId}/${path}`, { signal });
  const base = `${origin}/courses/${t.courseId}`;
  let kind: string = t.kind;
  let id = t.id;
  let seq: Sequence['items'] = undefined;
  const assetType = { item: 'ModuleItem', assignment: 'Assignment', discussion: 'Discussion', file: 'File', page: '' }[t.kind];
  if (assetType) {
    const s = (await api(`module_item_sequence?asset_type=${assetType}&asset_id=${encodeURIComponent(t.id)}`).catch(() => null)) as Sequence | null;
    seq = s?.items;
  }
  const step = seq?.[0];
  if (t.kind === 'item') {
    const cur = step?.current;
    if (!cur) throw new Error('This item isn’t available to peek.');
    kind = ({ Page: 'page', Assignment: 'assignment', Discussion: 'discussion', File: 'file', Quiz: 'quiz', ExternalUrl: 'link', ExternalTool: 'tool' } as Record<string, string>)[cur.type ?? ''] ?? 'tool';
    id = String(kind === 'page' ? cur.page_url : cur.content_id);
    if (kind === 'quiz' || kind === 'link' || kind === 'tool') {
      return { kind: kind as PeekDoc['kind'], title: cur.title ?? 'Item', meta: [kind === 'quiz' ? 'Quizzes always open in Canvas.' : 'Opens outside this page.'],
        url: kind === 'link' && cur.external_url ? cur.external_url : cur.html_url ?? base, prev: step?.prev?.html_url, next: step?.next?.html_url };
    }
  }
  const nav = { prev: step?.prev?.html_url, next: step?.next?.html_url };
  switch (kind) {
    case 'page': {
      const p = await api(`pages/${encodeURIComponent(id)}`);
      return { kind: 'page', title: p.title ?? 'Page', html: p.body ?? '', meta: [p.updated_at ? `Updated ${when(p.updated_at)}` : ''].filter(Boolean), url: p.html_url ?? `${base}/pages/${id}`, ...nav };
    }
    case 'assignment': {
      const a = await api(`assignments/${id}?include[]=submission`);
      const quiz = a.is_quiz_assignment || (a.submission_types ?? []).includes('online_quiz');
      const sub = a.submission;
      const state = sub?.workflow_state === 'graded' && typeof sub.score === 'number' ? `Scored ${sub.score}${a.points_possible ? ` / ${a.points_possible}` : ''}`
        : sub?.submitted_at ? 'Submitted' : sub?.missing ? 'Missing' : null;
      return {
        kind: quiz ? 'quiz' : 'assignment', title: a.name ?? 'Assignment',
        html: quiz || a.locked_for_user ? undefined : a.description ?? '',
        meta: [a.due_at ? `Due ${when(a.due_at)}` : 'No due date', a.points_possible ? `${a.points_possible} pts` : '', state ?? '', a.locked_for_user ? a.lock_explanation ?? 'Locked' : ''].filter(Boolean)
          .map((m) => m.replace(/<[^>]*>/g, '')),
        url: a.html_url ?? `${base}/assignments/${id}`, ...nav,
      };
    }
    case 'discussion': {
      const d = await api(`discussion_topics/${id}`);
      return { kind: 'discussion', title: d.title ?? 'Discussion', html: d.message ?? '', meta: [d.author?.display_name ?? '', when(d.posted_at) ?? ''].filter(Boolean),
        url: d.html_url ?? `${base}/discussion_topics/${id}`, ...nav };
    }
    case 'file': {
      const f = await api(`files/${id}`);
      const type = String(f['content-type'] ?? '');
      return { kind: 'file', title: f.display_name ?? 'File', meta: [size(f.size) ?? '', type.split('/').pop()?.toUpperCase() ?? '', f.updated_at ? `Updated ${when(f.updated_at)}` : ''].filter(Boolean),
        url: `${base}/files/${id}`, download: typeof f.url === 'string' ? f.url : undefined, image: type.startsWith('image/') && typeof f.url === 'string' ? f.url : undefined, ...nav };
    }
  }
  throw new Error('This item isn’t available to peek.');
}

const ALLOWED = new Set(['href', 'src', 'alt', 'title', 'colspan', 'rowspan', 'width', 'height']);
const DROP = 'script,style,link,meta,base,frame,object,embed,form,input,button,select,textarea,noscript,template,svg,math,audio,video,source,track';

/** Instructor HTML, made inert: no scripts, handlers, styles, forms or frames. Embedded
 * frames become a link. Relative URLs resolve against the school. */
export function sanitize(html: string, origin: string, doc: Document = document): DocumentFragment {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  for (const frame of parsed.body.querySelectorAll('iframe')) {
    const a = parsed.createElement('a');
    a.setAttribute('href', frame.getAttribute('src') ?? '');
    a.textContent = frame.getAttribute('title') || 'Open embedded content';
    const p = parsed.createElement('p');
    p.append(a);
    frame.replaceWith(p);
  }
  parsed.body.querySelectorAll(DROP).forEach((el) => el.remove());
  for (const el of parsed.body.querySelectorAll('*')) {
    for (const { name, value } of [...el.attributes]) {
      if (!ALLOWED.has(name)) el.removeAttribute(name);
      else if (name === 'href' || name === 'src') {
        try {
          const u = new URL(value, origin);
          if (u.protocol === 'https:' || (name === 'href' && u.protocol === 'mailto:')) el.setAttribute(name, u.href);
          else el.removeAttribute(name);
        } catch {
          el.removeAttribute(name);
        }
      }
    }
    if (el.localName === 'a') el.setAttribute('rel', 'noopener noreferrer');
    if (el.localName === 'img') el.setAttribute('loading', 'lazy');
  }
  const frag = doc.createDocumentFragment();
  for (const node of [...parsed.body.childNodes]) frag.append(doc.importNode(node, true));
  return frag;
}
