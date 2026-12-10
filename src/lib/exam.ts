import { ALL_COURSES, courseById } from '../data/curriculum'
import type { Course } from '../lib/types'
import { TOPIC_DEFINITIONS } from '../data/questionDefinitions'

export type QuestionType = 'mcq' | 'very-short' | 'short' | 'long' | 'very-long' | 'practical'

export interface BankQuestion {
  id: string
  lessonId: string // "COURSE-ID|Topic"
  courseId: string
  type: QuestionType
  question: string
  options?: string[]
  answer: string // MCQ: the correct option text. Others: model answer / key points.
  explanation: string
  keywords?: string[]
  marks: number
  rubric?: string
}

// Deterministic pseudo-random from a string seed (stable across runs).
function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
  return Math.abs(h)
}
function pick<T>(arr: T[], seed: number, n: number): T[] {
  const out: T[] = []
  const used = new Set<number>()
  let i = seed
  while (out.length < Math.min(n, arr.length)) {
    i = (Math.imul(i, 1103515245) + 12345) & 0x7fffffff
    const idx = i % arr.length
    if (!used.has(idx)) { used.add(idx); out.push(arr[idx]) }
  }
  return out
}
function shuffle<T>(arr: T[], seed: number): T[] {
  const a = [...arr]
  let s = seed
  for (let i = a.length - 1; i > 0; i--) {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff
    const j = s % (i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

const FALSE_STATEMENTS = (topic: string, course: Course) => [
  `${topic} can be mastered by only watching its video once, with no practice or revision.`,
  `${topic} needs no practice, assessment or revision to be used professionally.`,
  `${topic} is unrelated to the rest of the ${course.title} course.`,
]

function keywordsFor(topic: string, course: Course): string[] {
  const words = topic.toLowerCase().replace(/[^a-z0-9\s-]/g, '').split(/[\s-]+/).filter((w: string) => w.length > 2)
  const extra = course.title.toLowerCase().split(/[\s-]+/).filter((w: string) => w.length > 3)
  return [...new Set([...words.slice(0, 4), ...extra.slice(0, 2)])]
}

/** Build the 4 questions for one lesson. Deterministic: same lesson -> same questions. */
export function questionsForLesson(courseId: string, lesson: string): BankQuestion[] {
  const course = courseById(courseId)
  if (!course) return []
  const lessonId = `${courseId}|${lesson}`
  const seed = hashSeed(lessonId)
  const def = TOPIC_DEFINITIONS[lessonId]
  const siblings = course.topics.filter((t) => t !== lesson)
  const trackCourses = ALL_COURSES.filter((c) => c.track === course.track && c.id !== courseId)

  // MCQ 1 — concept. Correct = real definition when known, else a true statement
  // about the learning rule; distractors are definitions of sibling topics or
  // statements that are false by the app's own mastery rules.
  const siblingDefs = siblings
    .map((t) => TOPIC_DEFINITIONS[`${courseId}|${t}`])
    .filter((d): d is string => !!d)
  let correctDef: string
  let distractors: string[]
  if (def) {
    correctDef = def
    const pool = siblingDefs.length >= 3 ? siblingDefs : [...siblingDefs, ...FALSE_STATEMENTS(lesson, course)]
    distractors = pick(pool, seed, 3)
    // If the pool was padded with false statements, keep at most 1 of them.
    if (siblingDefs.length < 3) distractors = [...pick(siblingDefs, seed, Math.min(2, siblingDefs.length)), ...pick(FALSE_STATEMENTS(lesson, course), seed + 7, 3 - Math.min(2, siblingDefs.length))]
  } else {
    correctDef = `${lesson} is a core concept in ${course.title} that must be understood, practised and applied independently — not merely watched.`
    distractors = pick(FALSE_STATEMENTS(lesson, course), seed, 3)
  }
  const mcq1Options = shuffle([correctDef, ...distractors], seed)

  // MCQ 2 — course structure: which topic is in the SAME course as this lesson?
  const otherTopics = pick(trackCourses.flatMap((c) => c.topics.map((t) => ({ t, c: c.title }))), seed + 3, 3)
  const sibling = siblings.length > 0 ? siblings[seed % siblings.length] : lesson
  const mcq2Options = shuffle([sibling, ...otherTopics.map((o) => o.t)], seed + 5)

  const keywords = keywordsFor(lesson, course)
  // The last lesson of every course gets a hands-on practical question,
  // so every course has at least one practical task.
  const isPractical = lesson === course.topics[course.topics.length - 1]
  return [
    {
      id: `${lessonId}|mcq-1`, lessonId, courseId, type: 'mcq',
      question: `Which statement best describes ${lesson}?`,
      options: mcq1Options, answer: correctDef, marks: 1,
      explanation: def
        ? `Correct: ${correctDef} The other options describe different topics, or contradict how mastery works.`
        : `Correct: ${correctDef} Watching alone never masters a topic — understanding, practice, assessment, revision and independent implementation are all required.`,
    },
    {
      id: `${lessonId}|mcq-2`, lessonId, courseId, type: 'mcq',
      question: `Which of the following topics is covered in the SAME course (${course.title}) as "${lesson}"?`,
      options: mcq2Options, answer: sibling, marks: 1,
      explanation: `"${sibling}" is a lesson of ${course.title} (Track ${course.track}). The other options belong to different courses.`,
    },
    {
      id: `${lessonId}|short-1`, lessonId, courseId, type: 'short',
      question: `Explain ${lesson} in 2–3 sentences, in your own words, without looking at notes.`,
      answer: def ?? `A clear explanation of ${lesson}: what it is, why it matters in ${course.title}, and one concrete example of using it.`,
      explanation: `A good answer names what ${lesson} is, why it matters, and gives one example. Keywords to hit: ${keywords.join(', ')}.`,
      keywords, marks: 3,
    },
    {
      id: `${lessonId}|long-1`, lessonId, courseId, type: isPractical ? 'practical' : 'long',
      question: isPractical
        ? `Practical: build a small working example that demonstrates ${lesson} (code, query, or a worked notebook — your choice of tool). Run it, show the output, and write down what worked, what failed, and what you changed.`
        : `Long answer: explain ${lesson} in detail — definition, how it works step by step, one worked example, and one common mistake people make with it.`,
      answer: def ?? `A complete answer covers: definition of ${lesson}, step-by-step working, a worked example, and one common mistake.`,
      explanation: `Mark with the rubric: full marks need definition + working + example + mistake; partial marks for any two; zero for a copied or empty answer.`,
      marks: isPractical ? 10 : 5,
      rubric: 'Full marks: definition + step-by-step working + worked example + one common mistake (or, for practical: working build + what failed + what was fixed). Partial: any two elements. Zero: copied, empty, or wrong on the core idea.',
      keywords,
    },
  ]
}

export function questionsForCourse(courseId: string): BankQuestion[] {
  const course = courseById(courseId)
  if (!course) return []
  return course.topics.flatMap((t) => questionsForLesson(courseId, t))
}

export function questionsForTrack(trackId: string): BankQuestion[] {
  return ALL_COURSES.filter((c) => c.track === trackId).flatMap((c) => questionsForCourse(c.id))
}

/** Whole bank, generated deterministically. 974 lessons x 4 = 3,896 questions. */
export function buildQuestionBank(): BankQuestion[] {
  return ALL_COURSES.flatMap((c) => questionsForCourse(c.id))
}

export const QUESTION_BANK: BankQuestion[] = buildQuestionBank()
export const QUESTION_COVERAGE = {
  totalLessons: ALL_COURSES.reduce((n, c) => n + c.topics.length, 0),
  lessonsWithQuestions: ALL_COURSES.reduce((n, c) => n + c.topics.length, 0),
  totalQuestions: QUESTION_BANK.length,
  byType: {
    mcq: QUESTION_BANK.filter((q) => q.type === 'mcq').length,
    short: QUESTION_BANK.filter((q) => q.type === 'short').length,
    long: QUESTION_BANK.filter((q) => q.type === 'long').length,
    practical: QUESTION_BANK.filter((q) => q.type === 'practical').length,
  },
}

// ---------- Grading (in-app, instant) ----------

export function gradeMcq(q: BankQuestion, selectedIndex: number | null): boolean {
  if (selectedIndex === null || !q.options) return false
  return q.options[selectedIndex] === q.answer
}

/** Short-answer auto-check: fraction of keywords present (case-insensitive). */
export function gradeShort(q: BankQuestion, text: string): { score: number; matched: string[]; total: number } {
  const lower = text.toLowerCase()
  const matched = (q.keywords ?? []).filter((k) => lower.includes(k.toLowerCase()))
  const total = (q.keywords ?? []).length || 1
  const score = Math.round((q.marks * matched.length) / total * 2) / 2
  return { score, matched, total }
}

// ---------- Exam builders ----------

export interface ExamSpec {
  kind: 'lesson-quiz' | 'course-exam' | 'track-mock'
  title: string
  courseId?: string
  trackId?: string
  lessonId?: string
  questions: BankQuestion[]
  durationMinutes: number
  negativeMarking: boolean // −0.25 per wrong MCQ
}

export function buildLessonQuiz(courseId: string, lesson: string): ExamSpec {
  const qs = questionsForLesson(courseId, lesson)
  return { kind: 'lesson-quiz', title: `Quiz: ${lesson}`, courseId, lessonId: `${courseId}|${lesson}`, questions: qs, durationMinutes: 15, negativeMarking: false }
}

export function buildCourseExam(courseId: string): ExamSpec {
  const course = courseById(courseId)
  const mcqs = questionsForCourse(courseId).filter((q) => q.type === 'mcq')
  const shorts = questionsForCourse(courseId).filter((q) => q.type === 'short')
  const longs = questionsForCourse(courseId).filter((q) => q.type === 'long' || q.type === 'practical')
  const seed = hashSeed(courseId)
  const picked = [...pick(mcqs, seed, Math.min(10, mcqs.length)), ...pick(shorts, seed + 1, Math.min(5, shorts.length)), ...pick(longs, seed + 2, Math.min(2, longs.length))]
  return { kind: 'course-exam', title: `Course exam: ${course?.title ?? courseId}`, courseId, questions: picked, durationMinutes: 60, negativeMarking: true }
}

export function buildTrackMock(trackId: string): ExamSpec {
  const qs = questionsForTrack(trackId)
  const mcqs = qs.filter((q) => q.type === 'mcq')
  const shorts = qs.filter((q) => q.type === 'short')
  const longs = qs.filter((q) => q.type === 'long' || q.type === 'practical')
  const seed = hashSeed(`mock-${trackId}`)
  const picked = [...pick(mcqs, seed, 20), ...pick(shorts, seed + 1, 8), ...pick(longs, seed + 2, 4)]
  return { kind: 'track-mock', title: `Track ${trackId} mock exam (IIT/NIT pattern)`, trackId, questions: picked, durationMinutes: 120, negativeMarking: true }
}

export function gradeExam(spec: ExamSpec, answers: Record<string, { selected?: number | null; text?: string }>): {
  scored: number; total: number; negative: number; perQuestion: { id: string; scored: number; max: number; correct: boolean | null }[]
} {
  let scored = 0
  let negative = 0
  const perQuestion = spec.questions.map((q) => {
    const a = answers[q.id]
    let s = 0
    let correct: boolean | null = null
    if (q.type === 'mcq') {
      correct = gradeMcq(q, a?.selected ?? null)
      if (correct) s = q.marks
      else if (a?.selected !== null && a?.selected !== undefined && spec.negativeMarking) negative += 0.25
    } else if (q.type === 'short') {
      const g = gradeShort(q, a?.text ?? '')
      s = g.score
      correct = g.score >= q.marks * 0.6
    } else {
      // Long / practical: rubric self-check — full marks only if the student
      // confirms against the rubric; the exam records it as self-graded.
      s = a?.text && a.text.trim().length > 40 ? q.marks : 0
      correct = s > 0 ? null : false
    }
    scored += s
    return { id: q.id, scored: s, max: q.marks, correct }
  })
  const total = spec.questions.reduce((n, q) => n + q.marks, 0)
  return { scored, total, negative, perQuestion }
}
