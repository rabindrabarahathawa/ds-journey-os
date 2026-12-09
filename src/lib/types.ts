export type LessonStatus = 'not-started' | 'learning' | 'practicing' | 'needs-revision' | 'completed' | 'mastered'
export type Difficulty = 'Beginner' | 'Intermediate' | 'Advanced'
export type Priority = 1 | 2 | 3 | 4 | 5 | 6

export interface Course {
  id: string
  track: string
  title: string
  description: string
  difficulty: Difficulty
  durationHours: number
  priority: Priority
  prerequisites: string[] // course ids
  objectives: string[]
  topics: string[] // lessons
  resources: { title: string; url: string; kind: string }[]
  project?: string
}

export interface Track {
  id: string
  label: string
  title: string
  description: string
  priority: Priority
  courses: Course[]
}

export interface Task {
  id: string
  title: string
  description?: string
  status: 'todo' | 'in-progress' | 'done' | 'cancelled'
  priority: 'low' | 'medium' | 'high' | 'urgent'
  dueDate?: string
  estimatedMinutes?: number
  actualMinutes?: number
  courseId?: string
  projectId?: string
  createdAt: string
}

export interface Note {
  id: string
  title: string
  body: string
  category: string
  tags: string[]
  courseId?: string
  lesson?: string // topic string inside the linked course (Course.topics[])
  favorite: boolean
  updatedAt: string
}

export interface Project {
  id: string
  name: string
  courseId?: string
  category: string
  status: 'idea' | 'research' | 'data' | 'development' | 'testing' | 'deployment' | 'documentation' | 'completed'
  problem: string
  objectives: string
  stack: string
  github?: string
  liveUrl?: string
  reflection?: string
  /** In-app evidence entries (text note + optional link). Internal only —
   *  never claim an external certificate. Stored locally / in the projects row. */
  evidence?: { text: string; url?: string }[]
  checklist: Record<string, boolean>
  createdAt: string
}

export interface Skill {
  id: string
  name: string
  category: string
  level: number // 1..5
  confidence: number // 1..5
  evidence: string[]
  lastPracticed?: string
  nextAction?: string
}

export interface Flashcard {
  id: string
  question: string
  answer: string
  courseId?: string
  topic: string
  difficulty: number
  confidence: number
  nextReview: string
  reviewCount: number
  mistakes: number
  /** Index into the Day 1/3/7/14/30/60 interval ladder (0..5). Local-only. */
  intervalIdx?: number
}

export interface QuizAttempt {
  id: string
  quizTitle: string
  courseId?: string
  score: number
  total: number
  date: string
  weakTopics: string[]
  // Exam-engine fields (Phase 3). Stored in the local cache so a past attempt
  // can re-open its review screen; the Supabase write-through in the store
  // only sends the base columns above, so these are local-only until the
  // quiz_attempts table gains matching columns.
  kind?: 'lesson-quiz' | 'course-exam' | 'track-mock'
  examId?: string // lesson: "COURSE-ID|Topic"; course: courseId; track: trackId
  tabSwitches?: number
  autoSubmitted?: boolean
  negative?: number
  answers?: Record<string, { selected?: number | null; text?: string }>
}

export interface FocusSession {
  id: string
  startedAt: string
  minutes: number
  courseId?: string
  taskId?: string
  /** Topic string inside the linked course (Course.topics[]). */
  lesson?: string
  objective?: string
  notes?: string
  distractions?: string[]
  /** Planned session length in minutes (Focus Room report). Local-only. */
  plannedMinutes?: number
  /** End-of-session report: was the objective met? Local-only. */
  objectiveMet?: boolean
}

export interface SemesterSubject {
  id: string
  semester: number
  name: string
  code?: string
  credits?: number
  faculty?: string
  marks?: number
  totalMarks?: number
  attendancePct?: number
  mappedTrackId?: string
  notes?: string
}

export interface Assignment {
  id: string
  title: string
  subjectId?: string
  dueDate: string
  status: 'pending' | 'submitted' | 'graded'
  marks?: number
}

export interface JobApplication {
  id: string
  company: string
  role: string
  status: 'interested' | 'applied' | 'assessment' | 'interview' | 'rejected' | 'offer' | 'accepted'
  appliedDate: string
  notes?: string
}

export interface Resource {
  id: string
  title: string
  url: string
  kind: string
  courseId?: string
  status: 'saved' | 'in-progress' | 'completed'
  rating: number
}

export interface Paper {
  id: string
  title: string
  authors: string
  year: number
  venue: string
  url?: string
  status: 'to-read' | 'reading' | 'reviewed' | 'implemented'
  abstract?: string
  understanding?: string
}

export interface Exercise {
  id: string
  title: string
  kind: 'python' | 'sql' | 'dsa' | 'stats' | 'ml'
  difficulty: Difficulty
  courseId?: string
  question: string
  expectedOutput?: string
  externalUrl?: string
  status: 'not-started' | 'attempted' | 'solved'
  attempts: number
}

export interface PlanBlock {
  id: string
  date: string
  start: string
  end: string
  title: string
  kind: string
  confirmed: boolean
  done: boolean
  actualMinutes?: number
  /** True when the block was created by "Generate today's plan". Generated
   *  blocks are the only ones regeneration may replace; a confirmed block
   *  is never touched. Local-only. */
  generated?: boolean
}

export interface LessonProgress {
  courseId: string
  lesson: string
  status: LessonStatus
  confidence: number
  evidence: { understanding: boolean; practice: boolean; assessment: boolean; revision: boolean; implementation: boolean }
  updatedAt: string
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system'
  primaryCloud: 'AWS' | 'Azure' | 'GCP'
  dailyTargetMinutes: number
  targetJobYear: number
  targetSeniorYear: number
  specialization: string
  displayName?: string
}
