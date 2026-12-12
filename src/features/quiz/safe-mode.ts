import type { Platform } from '../../core/types';

/**
 * Quiz Safe Mode: on any quiz, exam or proctored page, Bookie removes every style and
 * element it added. False positives are acceptable (the page just looks stock);
 * false negatives are not, so patterns lean broad.
 */
const PATH_PATTERNS: Record<Platform | 'any', RegExp[]> = {
  canvas: [
    /\/quizzes\/\d+\/(take|history|submissions)/,
    /\/quizzes\/\d+(\/|$|\?)/, // quiz landing page often auto-launches the attempt
    /\/assignments\/\d+.*[?&]module_item_id=.*quiz/i,
    /\/courses\/\d+\/lti\/.*quiz/i,
  ],
  brightspace: [/\/d2l\/lms\/quizzing\//, /\/d2l\/lms\/survey\/user\/attempt/, /quiz_start_frame|attempt\.d2l/i],
  blackboard: [
    /\/webapps\/assessment\/(take|review)/,
    /\/ultra\/courses\/[^/]+\/outline\/assessment\//,
    /\/ultra\/.*\/(test|assessment|attempt)/,
  ],
  moodle: [/\/mod\/quiz\/(view|attempt|summary|startattempt|review|processattempt)\.php/, /\/mod\/(hvp|lesson)\/.*attempt/],
  classroom: [/\/quiz\//, /\/forms\//],
  any: [
    /\/(quiz|quizzes|exam|exams|test|tests|assessment|assessments)\/[^?#]*\b(take|attempt|start|launch)\b/i,
    /\/proctor/i,
    /lockdown/i,
    /respondus/i,
    /honorlock|proctorio|examity|proctoru|examsoft/i,
  ],
};

/** iframes or elements that indicate an embedded exam on an otherwise normal page. */
const DOM_SIGNALS = [
  'iframe[src*="quiz-lti"]',
  'iframe[src*="quiz_lti"]',
  // Canvas New Quizzes launches by posting a form into a blank iframe.
  'form[action*="quiz-lti"]',
  'form[action*="quiz_lti"]',
  'iframe[src*="/quizzes/"]',
  'iframe[src*="proctor"]',
  'iframe[src*="respondus"]',
  'iframe[src*="lockdown"]',
  'iframe[src*="honorlock"]',
  '#quiz-instructions',
  '#submit_quiz_form',
  '#questions.assessment_questions',
  '.quiz-header .quiz_timer',
  '#responseform input[name="attempt"]', // Moodle attempt form
  'form[action*="/mod/quiz/processattempt.php"]',
  '[data-testid="quiz-taking"]',
  'd2l-quiz-attempt',
];

export function isQuizUrl(url: string | URL, platform?: Platform): boolean {
  const u = typeof url === 'string' ? safeUrl(url) : url;
  if (!u) return false;
  const target = u.pathname + u.search;
  const lists = platform ? [PATH_PATTERNS[platform], PATH_PATTERNS.any] : Object.values(PATH_PATTERNS);
  return lists.some((list) => list.some((re) => re.test(target)));
}

const SIGNALS = DOM_SIGNALS.join(',');

export function hasQuizDom(root: ParentNode = document): boolean {
  return root.querySelector(SIGNALS) !== null;
}

/** Whether these mutations brought in exam content. Looks only at what changed, so it is
 * cheap enough to run synchronously on every batch. */
export function addsQuizDom(records: MutationRecord[]): boolean {
  const signals = (n: Node) => n instanceof Element && (n.matches(SIGNALS) || n.querySelector(SIGNALS) !== null);
  return records.some((r) => (r.type === 'attributes' ? signals(r.target) : [...r.addedNodes].some(signals)));
}

/** Lockdown browsers identify themselves in the user agent. */
export function isLockdownBrowser(ua: string = navigator.userAgent): boolean {
  return /lockdown|respondus|safe ?exam ?browser|SEB\//i.test(ua);
}

export function shouldSuspend(url: string | URL, platform?: Platform, root?: ParentNode, ua?: string): boolean {
  return isQuizUrl(url, platform) || isLockdownBrowser(ua) || (root ? hasQuizDom(root) : false);
}

function safeUrl(s: string): URL | null {
  try {
    return new URL(s);
  } catch {
    return null;
  }
}
