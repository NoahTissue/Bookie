/**
 * Turns a pasted Spotify / YouTube / Apple Music link into its official embed URL.
 * Only these three hosts are allowed (they're also the only frame-src in the extension CSP).
 */
export interface Embed {
  provider: 'spotify' | 'youtube' | 'apple';
  src: string;
  height: number;
}

export function toEmbed(input: string): Embed | null {
  let u: URL;
  try {
    u = new URL(input.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:') return null;
  const host = u.hostname.replace(/^www\./, '').replace(/^m\./, '');

  if (host === 'open.spotify.com') {
    const m = /^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(playlist|album|track|show|episode|artist)\/([A-Za-z0-9]+)/.exec(u.pathname);
    if (!m) return null;
    return { provider: 'spotify', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, height: m[1] === 'track' ? 152 : 352 };
  }

  if (host === 'youtube.com' || host === 'music.youtube.com' || host === 'youtu.be' || host === 'youtube-nocookie.com') {
    const list = u.searchParams.get('list');
    const vid =
      host === 'youtu.be' ? u.pathname.slice(1) : u.searchParams.get('v') ?? /^\/(?:embed|shorts|live)\/([\w-]{11})/.exec(u.pathname)?.[1];
    const safeList = list && /^[\w-]+$/.test(list) ? list : null;
    const safeVid = vid && /^[\w-]{11}$/.test(vid) ? vid : null;
    if (safeList && !safeVid) return { provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${safeList}`, height: 220 };
    if (safeVid)
      return {
        provider: 'youtube',
        src: `https://www.youtube-nocookie.com/embed/${safeVid}${safeList ? `?list=${safeList}` : ''}`,
        height: 220,
      };
    return null;
  }

  if (host === 'music.apple.com' || host === 'embed.music.apple.com') {
    if (!/^\/[a-z]{2}\/(playlist|album|station|song)\//.test(u.pathname)) return null;
    return { provider: 'apple', src: `https://embed.music.apple.com${u.pathname}${u.search}`, height: 352 };
  }
  return null;
}
