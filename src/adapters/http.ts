/**
 * The only network helper adapters may use. Read-only by construction: it can only issue
 * same-origin GET requests, with the user's existing session cookies. There is no way to
 * pass a method or a body.
 */
export class LmsHttpError extends Error {
  constructor(public status: number, public path: string) {
    super(`GET ${path} failed with ${status}`);
  }
}

export interface GetOptions {
  signal?: AbortSignal;
  /** Follow `Link: <…>; rel="next"` up to this many pages (Canvas pagination). */
  maxPages?: number;
  fetchImpl?: typeof fetch;
}

/** Canvas prefixes JSON with `while(1);` to block JSON hijacking. */
export function parseLmsJson(text: string): unknown {
  return JSON.parse(text.replace(/^\s*while\s*\(1\);/, ''));
}

export function nextLink(header: string | null): string | null {
  if (!header) return null;
  return /<([^<>]+)>\s*;[^,<]*\brel="?next\b/.exec(header)?.[1] ?? null;
}

export async function getJson<T = unknown>(origin: string, path: string, opts: GetOptions = {}): Promise<T> {
  const f = opts.fetchImpl ?? fetch;
  let url: string | null = new URL(path, origin).toString();
  const maxPages = opts.maxPages ?? 1;
  const out: unknown[] = [];
  let single: unknown;
  for (let page = 0; url && page < maxPages; page++) {
    const u: URL = new URL(url);
    if (u.protocol !== 'https:' || u.origin !== origin) throw new LmsHttpError(0, path);
    const res = await f(u.toString(), {
      method: 'GET',
      mode: 'same-origin',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
      signal: opts.signal,
      redirect: 'error',
    });
    if (!res.ok) throw new LmsHttpError(res.status, path);
    const data = parseLmsJson(await res.text());
    if (Array.isArray(data)) out.push(...data);
    else {
      single = data;
      break;
    }
    url = nextLink(res.headers.get('Link'));
  }
  return (single ?? out) as T;
}
