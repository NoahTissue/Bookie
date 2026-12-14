/** The onboarding steps. Every title is exactly four words: tested in tests/welcome.test.ts. */
export const STEPS = [
  { id: 'hello', title: 'Canvas, but way better.' },
  { id: 'theme', title: 'Pick your favorite vibe.' },
  { id: 'dashboard', title: 'Make Canvas feel yours.' },
  { id: 'powers', title: 'Switch on the superpowers.' },
  { id: 'access', title: 'Connect Bookie to Canvas.' },
  { id: 'done', title: 'You’re all set. Enjoy!' },
] as const;
export type StepId = (typeof STEPS)[number]['id'];
