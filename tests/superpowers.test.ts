// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { buildClassIndex } from '../src/features/search/class-index';
import { peekTarget, sanitize } from '../src/features/peek/peek';
import { STEPS } from '../src/entrypoints/welcome/steps';
import { lastPopupTab, POPUP_TABS, rememberPopupTab } from '../src/entrypoints/popup/model';
import { rank } from '../src/features/palette/fuzzy';
import { DEFAULT_SETTINGS, type ClassItem } from '../src/core/storage';
import { freshIds, idsForPath, NEW_FOR_MS, trackNew } from '../src/features/news/whats-new';

const O = 'https://school.instructure.com';

describe('Class Search index', () => {
  const items = buildClassIndex(O, '101', {
    modules: [{ id: 1, name: ' Week 7 ', items: [
      { id: 61, title: 'Overview', type: 'Page', page_url: 'overview', html_url: O + '/courses/101/modules/items/61' },
      { id: 62, title: 'Slides.pdf', type: 'File', content_id: 713 },
      { id: 63, title: 'Week 7', type: 'SubHeader' },
      { id: 64, title: 'Quiz 9', type: 'Quiz', content_id: 7001 },
      { id: 65, title: 'Mitosis animation', type: 'ExternalUrl', external_url: 'https://example.edu' },
    ] }],
    pages: [{ url: 'overview', title: 'Overview (dup)' }, { url: 'syllabus-notes', title: 'Syllabus notes' }],
    files: [{ id: 713, display_name: 'Slides.pdf' }, { id: 730, display_name: ' Template.docx ' }],
    assignments: [{ id: 5001, name: 'Lab report 4' }, { id: 7001, name: 'Quiz 9', is_quiz_assignment: true }, { id: 9, name: '' }],
  });

  it('keeps module items first, skips headers and blanks, and never lists anything twice', () => {
    expect(items.map((i) => i.id)).toEqual(['page:overview', 'file:713', 'quiz:7001', 'link:65', 'assignment:5001', 'page:syllabus-notes', 'file:730']);
    expect(items[0]).toMatchObject({ title: 'Overview', module: 'Week 7', url: O + '/courses/101/modules/items/61' });
    expect(items[1]!.url).toBe(O + '/courses/101/modules/items/62');
    expect(items.find((i) => i.id === 'file:730')).toMatchObject({ title: 'Template.docx', url: O + '/courses/101/files/730' });
  });

  it('caps very large classes', () => {
    const files = Array.from({ length: 1500 }, (_, i) => ({ id: i, display_name: 'f' + i }));
    expect(buildClassIndex(O, '1', { files })).toHaveLength(1200);
  });

  it('finds discussions, announcements and quizzes that sit outside Modules, once each', () => {
    const all = buildClassIndex(O, '220', {
      modules: [{ id: 2, name: 'Unit 3', items: [{ id: 90, title: 'Quiz: Frame stories', type: 'Quiz', content_id: 41 }] }],
      discussions: [{ id: 8100, title: 'Scheherazade and storytelling' }],
      announcements: [{ id: 8200, title: 'Essay deadline moved' }],
      quizzes: [{ id: 41, title: 'Quiz: Frame stories' }, { id: 42, title: 'Practice quiz' }],
      assignments: [
        { id: 6001, name: 'Scheherazade and storytelling', discussion_topic: { id: 8100 } },
        { id: 6002, name: 'Quiz: Frame stories', is_quiz_assignment: true, quiz_id: 41 },
        { id: 6003, name: 'Graded reply', discussion_topic: { id: 8300 } },
      ],
    });
    expect(all.map((i) => i.id)).toEqual(['quiz:41', 'discussion:8100', 'discussion:8200', 'quiz:42', 'discussion:8300']);
    expect(all.find((i) => i.id === 'discussion:8100')).toMatchObject({ url: O + '/courses/220/discussion_topics/8100', module: 'Discussions' });
    expect(all.find((i) => i.id === 'discussion:8200')).toMatchObject({ module: 'Announcements' });
    expect(all.find((i) => i.id === 'discussion:8300')).toMatchObject({ title: 'Graded reply', url: O + '/courses/220/discussion_topics/8300' });
  });

  it('lets the class you are in win ties without burying better matches elsewhere', () => {
    const cmds = [{ label: 'Lab report 4', boost: 0 }, { label: 'Lab report 4', boost: 8 }, { label: 'Lab safety', boost: 8 }];
    const top = rank(cmds, 'lab report', (c) => c.label, 10, (c) => c.boost);
    expect(top.map((r) => r.item)).toEqual([cmds[1], cmds[0]]);
  });
});

describe('Peek targets', () => {
  it.each([
    ['/courses/101/modules/items/61', { courseId: '101', kind: 'item', id: '61' }],
    ['/courses/101/pages/how-cells-talk', { courseId: '101', kind: 'page', id: 'how-cells-talk' }],
    [O + '/courses/101/assignments/5001?module_item_id=3', { courseId: '101', kind: 'assignment', id: '5001' }],
    ['/courses/101/discussion_topics/8001', { courseId: '101', kind: 'discussion', id: '8001' }],
    ['/courses/101/announcements/9', { courseId: '101', kind: 'discussion', id: '9' }],
    ['/courses/101/files/713/download', { courseId: '101', kind: 'file', id: '713' }],
  ])('reads %s', (href, want) => expect(peekTarget(href, O)).toEqual(want));

  it.each([
    '/courses/101/quizzes/7001', '/courses/101/quizzes/7001/take', '/courses/101/assignments/syllabus', '/courses/101/modules',
    'https://evil.example/courses/101/pages/x', 'javascript:alert(1)', '/courses/101/files/713/edit',
  ])('never peeks %s', (href) => expect(peekTarget(href, O)).toBeNull());
});

describe('Peek sanitizer', () => {
  const html = (s: string) => {
    const div = document.createElement('div');
    div.append(sanitize(s, O));
    return div.innerHTML;
  };

  it('drops scripts, handlers, styles and forms', () => {
    const out = html('<p onclick="x()" style="color:red">Hi<script>alert(1)</script></p><style>p{}</style><form><input></form><img src="x" onerror="y()">');
    expect(out).not.toMatch(/script|onclick|onerror|style|form|input/);
    expect(out).toContain('<p>Hi</p>');
  });

  it('keeps https links safe and turns iframes into links', () => {
    const out = html('<a href="/courses/1/pages/a">A</a><a href="javascript:alert(1)">B</a><iframe src="https://www.youtube.com/embed/x"></iframe>');
    expect(out).toContain(`href="${O}/courses/1/pages/a"`);
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).not.toContain('javascript:');
    expect(out).not.toContain('<iframe');
    expect(out).toContain('https://www.youtube.com/embed/x');
  });

  it('lazy-loads images and drops non-https sources', () => {
    const out = html('<img src="/courses/1/files/2/preview" alt="d"><img src="http://plain.example/x.png">');
    expect(out).toContain('loading="lazy"');
    expect(out).toContain(`src="${O}/courses/1/files/2/preview"`);
    expect(out).not.toContain('http://plain.example');
  });
});

describe("What's New", () => {
  const item = (id: string, url: string): ClassItem => ({ id, title: id, kind: id.split(':')[0] as ClassItem['kind'], url });
  const week6 = [item('page:overview', O + '/courses/101/modules/items/61'), item('file:713', O + '/courses/101/modules/items/62')];
  const week7 = [...week6, item('file:714', O + '/courses/101/modules/items/63'), item('assignment:5001', O + '/courses/101/assignments/5001')];

  it('treats the first look at a class as a baseline, then flags additions', () => {
    const first = trackNew(undefined, week6, 1000);
    expect(freshIds(first, 1000).size).toBe(0);
    const second = trackNew(first, week7, 5000);
    expect([...freshIds(second, 5000)]).toEqual(['file:714', 'assignment:5001']);
    // Still new on the next read, with the time it was first seen.
    expect(trackNew(second, week7, 9000)['file:714']).toBe(5000);
  });

  it('forgets removed items and lets new ones expire after a week', () => {
    const seen = trackNew(trackNew(undefined, week6, 0), week7, 10);
    expect(Object.keys(trackNew(seen, week6, 20))).toEqual(['page:overview', 'file:713']);
    expect(freshIds(seen, 10 + NEW_FOR_MS).size).toBe(0);
  });

  it('knows which items a Canvas address opens', () => {
    expect(idsForPath(week7, '/courses/101/modules/items/63', O)).toEqual(['file:714']);
    expect(idsForPath(week7, O + '/courses/101/files/714/download', O)).toEqual(['file:714']);
    expect(idsForPath(week7, '/courses/101/assignments/5001?module_item_id=9', O)).toEqual(['assignment:5001', 'quiz:5001']);
    expect(idsForPath(week7, '/courses/101/pages/overview', O)).toEqual(['page:overview']);
    expect(idsForPath(week7, '/courses/101/modules', O)).toEqual([]);
    expect(idsForPath(week7, 'https://evil.example/courses/101/files/714', O)).toEqual([]);
  });
});

describe('Onboarding and popup', () => {
  it('says every onboarding step in exactly four words', () => {
    for (const s of STEPS) expect(s.title.split(/\s+/), s.id).toHaveLength(4);
  });

  it('opens the popup on Themes first, then wherever the student left it', () => {
    expect(POPUP_TABS[0].id).toBe('themes');
    const store = new Map<string, string>();
    const ls = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(lastPopupTab(ls)).toBe('themes');
    rememberPopupTab('grades', ls);
    expect(lastPopupTab(ls)).toBe('grades');
    store.set('bk-popup-tab', 'focus'); // retired tab
    expect(lastPopupTab(ls)).toBe('themes');
  });

  it('turns every superpower on by default', () => {
    expect(DEFAULT_SETTINGS).toMatchObject({ classSearch: true, peek: true, whatsNew: true });
  });
});
