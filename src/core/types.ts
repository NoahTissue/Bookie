// Shared domain types. Kept dependency-free so they can be imported anywhere,
// including unit tests running in Node.

export type Platform = 'canvas' | 'brightspace' | 'blackboard' | 'moodle' | 'classroom';

export interface Course {
  /** Stable key across origins: `${origin}|${id}` */
  key: string;
  id: string;
  origin: string;
  platform: Platform;
  name: string;
  code?: string;
  url: string;
  /** Current score 0–100 as reported by the LMS, if exposed. */
  scorePercent?: number | null;
  letter?: string | null;
}

export type TaskSource = 'lms' | 'personal';

export interface Subtask {
  id: string;
  title: string;
  done: boolean;
}

export interface Task {
  id: string;
  source: TaskSource;
  title: string;
  /** Epoch ms; undefined = no due date. */
  dueAt?: number;
  courseKey?: string;
  courseName?: string;
  url?: string;
  /** Completion as tracked by Bookie locally (never written back to the LMS). */
  done: boolean;
  doneAt?: number;
  /** For LMS items: the LMS already considers this submitted/complete. */
  lmsComplete?: boolean;
  pointsPossible?: number;
  /** Calendar events are things to attend, not work to hand in. Unset means assignment. */
  itemType?: 'assignment' | 'event';
  subtasks: Subtask[];
  notes?: string;
}

/** Locally-stored LMS snapshot for one origin. */
export interface LmsSnapshot {
  origin: string;
  platform: Platform;
  fetchedAt: number;
  courses: Course[];
  tasks: Task[];
}

export interface StudyBlock {
  id: string;
  /** Local date YYYY-MM-DD */
  date: string;
  /** HH:MM, 24h local */
  start: string;
  minutes: number;
  title: string;
  taskId?: string;
}

// ---------------------------------------------------------------- grades

export interface GradeItem {
  id: string;
  name: string;
  pointsPossible: number;
  /** Actual score from the LMS, null when ungraded. */
  score: number | null;
  /** User's hypothetical score; overrides `score` in what-if mode. */
  whatIf?: number | null;
  excluded?: boolean;
}

export interface GradeCategory {
  id: string;
  name: string;
  /** Percent weight 0–100. Ignored when the course is unweighted. */
  weight: number;
  dropLowest?: number;
  dropHighest?: number;
  /** Item ids the drop rules may never remove. */
  neverDrop?: string[];
  items: GradeItem[];
}

export interface CourseGrades {
  courseKey: string;
  weighted: boolean;
  categories: GradeCategory[];
}

export interface PastTerm {
  id: string;
  name: string;
  gpa: number;
  credits: number;
}

export interface CurrentCourseCredit {
  courseKey: string;
  name: string;
  credits: number;
  /** Manual letter override; otherwise derived from the course's percent. */
  letter?: string;
}
