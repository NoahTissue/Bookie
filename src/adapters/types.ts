import type { Course, CourseGrades, Platform, Task } from '../core/types';

export interface AdapterContext {
  origin: string;
  /** Root to scrape for DOM-based extraction (document in production, fixtures in tests). */
  root: ParentNode;
  now: number;
  signal?: AbortSignal;
}

export interface AdapterData {
  courses: Course[];
  tasks: Task[];
}

/** A dashboard course card the UI can decorate (badge, nickname, color). */
export interface CourseCardRef {
  courseId: string;
  card: HTMLElement;
  /** Where the grade badge goes. */
  badgeAnchor: HTMLElement;
  /** Element whose text is the course name (for nicknames). */
  titleEl?: HTMLElement | null;
  /** Colored header block (for card colors/gradients). */
  heroEl?: HTMLElement | null;
}

export interface LmsAdapter {
  platform: Platform;
  label: string;
  capabilities: {
    /** LMS exposes per-course grades Bookie can show and simulate. */
    grades: boolean;
    /** LMS exposes due dates Bookie can pull into the to-do list. */
    lmsTasks: boolean;
  };
  /** Pull courses and tasks. Must be read-only and must not throw: return what it could get. */
  load(ctx: AdapterContext): Promise<AdapterData>;
  /** Assignment-level grades for the what-if calculator. */
  loadGrades?(ctx: AdapterContext, courseId: string): Promise<CourseGrades | null>;
  /** Dashboard course cards currently in the DOM. */
  findCourseCards?(root: ParentNode): CourseCardRef[];
  /** CSS selector whose appearance means course cards may have (re)rendered. */
  cardContainerSelector?: string;
}
