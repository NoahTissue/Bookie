import { describe, expect, it } from 'vitest';
import { validateMsg } from '../src/core/messages';
import { normalizeOrigin } from '../src/core/domains';
import { DEFAULT_SETTINGS, type FocusState } from '../src/core/storage';
import { toEmbed } from '../src/features/focus/embeds';
import { advance, formatClock, pause, remainingMs, start } from '../src/features/focus/pomodoro';
import { cardsFromNote, importCards, parseCsv, quizChoices, review, studyQueue, type Flashcard } from '../src/features/notes/flashcards';
import { escapeHtml, renderMarkdown } from '../src/features/notes/markdown';
import { fuzzyMatch, rank } from '../src/features/palette/fuzzy';
import { parseQuickDue } from '../src/features/todo/actions';

const F = DEFAULT_SETTINGS.focus; // 25/5/15, long every 4
const T0 = new Date(2026, 11, 12, 9, 0).getTime();
const idle: FocusState = { phase: 'work', running: false, cycle: 0, today: { date: '', count: 0 } };

describe('pomodoro', () => {
  it('starts, pauses and resumes with the remaining time', () => {
    const s1 = start(idle, F, T0);
    expect(s1.endsAt).toBe(T0 + 25 * 60_000);
    const s2 = pause(s1, F, T0 + 10 * 60_000);
    expect(s2.running).toBe(false);
    expect(remainingMs(s2, F, T0 + 99 * 60_000)).toBe(15 * 60_000); // frozen while paused
    const s3 = start(s2, F, T0 + 20 * 60_000);
    expect(s3.endsAt).toBe(T0 + 35 * 60_000);
  });

  it('cycles work → short → … → long after 4 sessions and counts today', () => {
    let st = idle;
    const phases: string[] = [];
    for (let i = 0; i < 8; i++) {
      st = advance(st, F, T0 + i, st.phase === 'work');
      phases.push(st.phase);
    }
    expect(phases).toEqual(['short', 'work', 'short', 'work', 'short', 'work', 'long', 'work']);
    expect(st.today.count).toBe(4);
    expect(st.cycle).toBe(0); // reset after the long break
  });

  it('skipping a focus session does not count it', () => {
    const st = advance(start(idle, F, T0), F, T0 + 60_000, false);
    expect(st.today.count).toBe(0);
    expect(st.running).toBe(false);
    expect(advance(idle, { ...F, autoStart: true }, T0, true).endsAt).toBe(T0 + 5 * 60_000);
  });

  it('formats the clock', () => {
    expect(formatClock(25 * 60_000)).toBe('25:00');
    expect(formatClock(61_001)).toBe('01:02');
  });
});

describe('music embeds', () => {
  it.each([
    ['https://open.spotify.com/playlist/37i9dQZF1DX8NTLI2TtZa6?si=abc', 'https://open.spotify.com/embed/playlist/37i9dQZF1DX8NTLI2TtZa6'],
    ['https://open.spotify.com/intl-de/album/4aawyAB9vmqN3uQ7FjRGTy', 'https://open.spotify.com/embed/album/4aawyAB9vmqN3uQ7FjRGTy'],
    ['https://www.youtube.com/playlist?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG', 'https://www.youtube-nocookie.com/embed/videoseries?list=PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG'],
    ['https://youtu.be/jfKfPfyJRdk', 'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk'],
    ['https://www.youtube.com/watch?v=jfKfPfyJRdk&list=RDjf', 'https://www.youtube-nocookie.com/embed/jfKfPfyJRdk?list=RDjf'],
    ['https://music.apple.com/us/playlist/pure-focus/pl.u-abc123', 'https://embed.music.apple.com/us/playlist/pure-focus/pl.u-abc123'],
  ])('%s', (input, src) => {
    expect(toEmbed(input)?.src).toBe(src);
  });

  it('rejects other hosts, http and junk', () => {
    expect(toEmbed('https://evil.example/playlist/1')).toBeNull();
    expect(toEmbed('http://open.spotify.com/playlist/abc')).toBeNull();
    expect(toEmbed('javascript:alert(1)')).toBeNull();
    expect(toEmbed('https://www.youtube.com/watch?v=<script>')).toBeNull();
  });
});

describe('markdown', () => {
  it('renders the supported subset', () => {
    const html = renderMarkdown('# Title\n\nSome **bold** and *em* and `code` and ==mark==.\n\n- [x] done\n- [ ] todo\n\n1. one\n\n> quote\n\n```\n<b>raw</b>\n```');
    expect(html).toContain('<h2>Title</h2>');
    expect(html).toContain('<strong>bold</strong>');
    expect(html).toContain('<em>em</em>');
    expect(html).toContain('<code>code</code>');
    expect(html).toContain('<mark>mark</mark>');
    expect(html).toContain('<input type="checkbox" disabled checked> done');
    expect(html).toContain('<ol><li>one</li></ol>');
    expect(html).toContain('<blockquote>quote</blockquote>');
    expect(html).toContain('<pre><code>&lt;b&gt;raw&lt;/b&gt;</code></pre>');
  });

  it('never emits markup from input', () => {
    const html = renderMarkdown('<img src=x onerror=alert(1)> [x](javascript:alert(1)) [ok](https://a.example/?q="><script>)');
    expect(html).not.toMatch(/<img|<script|href="javascript/i);
    expect(html).toContain("[x](javascript:alert(1))"); // left as inert text
    expect(html).toContain('href="https://a.example/?q=&quot;&gt;&lt;script&gt;"');
    expect(escapeHtml(`'"<>&`)).toBe('&#39;&quot;&lt;&gt;&amp;');
  });
});

describe('flashcards', () => {
  it('reads term :: definition lines from notes', () => {
    expect(cardsFromNote('# Bio\nmitosis :: division\n- osmosis :: water moves\nnot a card')).toEqual([
      { front: 'mitosis', back: 'division' },
      { front: 'osmosis', back: 'water moves' },
    ]);
  });

  it('imports Quizlet tab export, custom separators, CSV and dash lists', () => {
    expect(importCards('cell\tbasic unit\nATP\tenergy currency')).toHaveLength(2);
    expect(importCards('a,b;c,d', { termSep: 'comma', cardSep: 'semicolon' })).toEqual([{ front: 'a', back: 'b' }, { front: 'c', back: 'd' }]);
    expect(importCards('term,definition\nosmosis,"water, across a membrane"\n"say ""hi""",greeting')).toEqual([
      { front: 'osmosis', back: 'water, across a membrane' },
      { front: 'say "hi"', back: 'greeting' },
    ]);
    expect(importCards('mitosis - cell division\nmeiosis - makes gametes')).toHaveLength(2);
    expect(importCards('')).toEqual([]);
  });

  it('parses multi-line quoted CSV fields', () => {
    expect(parseCsv('a,"line1\nline2"\r\nb,c')).toEqual([['a', 'line1\nline2'], ['b', 'c']]);
  });

  it('schedules with Leitner boxes and builds quiz choices', () => {
    const deck: Flashcard[] = ['a', 'b', 'c', 'd', 'e'].map((x, i) => ({ id: x, front: x, back: x.toUpperCase(), box: i % 2 }));
    expect(studyQueue(deck).map((c) => c.box)).toEqual([0, 0, 0, 1, 1]);
    expect(review(deck[1]!, true, 1).box).toBe(2);
    expect(review(deck[1]!, false, 1).box).toBe(0);
    const choices = quizChoices(deck[0]!, deck);
    expect(choices).toHaveLength(4);
    expect(choices).toContain('A');
    expect(new Set(choices).size).toBe(4);
  });
});

describe('command palette ranking', () => {
  const labels = ['Switch to dark mode', 'Start or pause focus timer', 'BIO 201: Cell Biology', 'Theme: Matcha', 'Open notes', 'Disable dark mode on Moodle'];

  it.each([
    ['dm', 'Switch to dark mode'],
    ['bio', 'BIO 201: Cell Biology'],
    ['matcha', 'Theme: Matcha'],
    ['st', 'Start or pause focus timer'],
    ['201', 'BIO 201: Cell Biology'],
  ])('“%s” ranks %s first', (q, label) => {
    expect(rank(labels, q, (x) => x)[0]!.item).toBe(label);
  });

  it('requires characters in order', () => {
    expect(fuzzyMatch('zz', 'Open notes')).toBeNull();
  });
});

describe('quick-add due dates', () => {
  const now = new Date(2026, 11, 12, 10).getTime(); // Saturday
  const day = (t?: number) => (t ? new Date(t).toDateString() : '');
  it('understands today, tomorrow, weekdays and m/d', () => {
    expect(parseQuickDue('Read ch. 5 tomorrow', now)).toEqual({ title: 'Read ch. 5', dueAt: new Date(2026, 11, 13, 23, 59).getTime() });
    expect(day(parseQuickDue('Lab fri', now).dueAt)).toBe(new Date(2026, 11, 18).toDateString());
    expect(day(parseQuickDue('Essay sat', now).dueAt)).toBe(new Date(2026, 11, 19).toDateString()); // next Saturday, not today
    expect(day(parseQuickDue('Quiz 1/9', now).dueAt)).toBe(new Date(2027, 0, 9).toDateString());
    expect(parseQuickDue('Just a title', now)).toEqual({ title: 'Just a title' });
  });
});

describe('message validation (content script → background)', () => {
  const note = { id: 'n1', courseKey: 'general', title: 'T', body: 'B', updatedAt: 1 };
  it('accepts well-formed messages', () => {
    expect(validateMsg({ type: 'notes:list' })).toBe(true);
    expect(validateMsg({ type: 'notes:put', note })).toBe(true);
    expect(validateMsg({ type: 'open:page', page: 'planner', hash: 'notes/n_1' })).toBe(true);
  });
  it('rejects unknown types, bad shapes and oversized payloads', () => {
    expect(validateMsg({ type: 'eval', code: '1' })).toBe(false);
    expect(validateMsg({ type: 'notes:put', note: { ...note, updatedAt: 'x' } })).toBe(false);
    expect(validateMsg({ type: 'notes:put', note: { ...note, body: 'x'.repeat(300_000) } })).toBe(false);
    expect(validateMsg({ type: 'open:page', page: 'https://evil.example' })).toBe(false);
    expect(validateMsg({ type: 'open:page', page: 'planner', hash: '"><script>' })).toBe(false);
    expect(validateMsg(null)).toBe(false);
  });
});

describe('custom domains', () => {
  it('normalizes what students type', () => {
    expect(normalizeOrigin('lms.myschool.edu')).toBe('https://lms.myschool.edu');
    expect(normalizeOrigin('https://Canvas.MySchool.edu/login?x=1')).toBe('https://canvas.myschool.edu');
    expect(normalizeOrigin('http://moodle.local.org:8080/')).toBe('http://moodle.local.org:8080');
    expect(normalizeOrigin('localhost')).toBeNull();
    expect(normalizeOrigin('')).toBeNull();
  });
});
