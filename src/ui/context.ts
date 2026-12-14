import type { LmsAdapter } from '../adapters/types';
import type { Course, Task } from '../core/types';
import type { ThemeEngine } from '../features/themes/engine';

/** The sidebar's four sections, in order of how often they're used. */
export type TabId = 'themes' | 'today' | 'grades' | 'more';
/** A section, or one of the tools tucked under More. */
export type View = TabId | 'focus' | 'notes';

/** What every injected panel can reach. */
export interface UiCtx {
  root: ShadowRoot;
  adapter: LmsAdapter;
  signal: AbortSignal;
  origin: string;
  engine: ThemeEngine;
  courses: Course[];
  tasks: Task[];
  completionLog: Record<string, number>;
  /** Course the user is looking at, from the URL. */
  currentCourse(): Course | undefined;
  rerender(): void;
  openTab(view: View): void;
  toast(message: string): void;
  openPage(page: 'planner' | 'options', hash?: string): void;
  /** Peek a Canvas link in place. False when Peek is off or can't show it. */
  peek(href: string | undefined): boolean;
  canPeek(href: string | undefined): boolean;
  now(): number;
}
