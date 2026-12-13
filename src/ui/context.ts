import type { LmsAdapter } from '../adapters/types';
import type { Course, Task } from '../core/types';
import type { ThemeEngine } from '../features/themes/engine';

export type TabId = 'today' | 'grades' | 'focus' | 'notes';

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
  openTab(tab: TabId): void;
  toast(message: string): void;
  openPage(page: 'planner' | 'options', hash?: string): void;
  now(): number;
}
