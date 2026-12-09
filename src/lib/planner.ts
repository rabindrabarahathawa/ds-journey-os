import { ALL_COURSES, PRIORITIES, courseById } from '../data/curriculum'
import type {
  Assignment, Exercise, Flashcard, LessonProgress, PlanBlock, QuizAttempt, Task,
} from './types'
import { courseProgress, getLessonProgress, todayStr } from './utils'

/**
 * Study Planner engine — everything is derived from real store records:
 * lesson progress, flashcards due for review, quiz attempts (weak topics),
 * tasks, assignments and exercises. No invented lessons, no dummy blocks.
 *
 * Priority engine (see PRIORITIES in curriculum.ts):
 *   P1 degree/CS · P2 Python/maths/stats/SQL/DS · P3 ML/DL ·
 *   P4 AI Eng/GenAI/LLM/RAG/agents · P5 Cloud/DE/MLOps · P6 advanced research
 */

export type RecommendationKind = 'lesson' | 'revision' | 'weak-topic' | 'task' | 'assignment' | 'exercise'

export interface Recommendation {
  id: string
  kind: RecommendationKind
  title: string
  detail: string
  reason: string
  /** Priority engine level 1..6. */
  priority: number
  minutes: number
  courseId?: string
  lesson?: string
  taskId?: string
  assignmentId?: string
  exerciseId?: string
}

export function priorityName(level: number): string {
  return PRIORITIES.find((p) => p.level === level)?.name ?? `P${level}`
}

/** First lesson of a course that is not completed/mastered, or null when done. */
export function nextUnmasteredLesson(
  lp: Record<string, LessonProgress>, courseId: string,
): { lesson: string; status: string } | null {
  const course = courseById(courseId)
  if (!course) return null
  for (const lesson of course.topics) {
    const p = getLessonProgress(lp, courseId, lesson)
    if (!p || (p.status !== 'completed' && p.status !== 'mastered')) {
      return { lesson, status: p?.status ?? 'not-started' }
    }
  }
  return null
}

function taskUrgency(t: Task): number {
  if (t.priority === 'urgent') return 0
  if (t.priority === 'high') return 1
  if (t.priority === 'medium') return 2
  return 3
}

export interface RecommendationInput {
  lessonProgress: Record<string, LessonProgress>
  flashcards: Flashcard[]
  tasks: Task[]
  assignments: Assignment[]
  exercises: Exercise[]
  quizAttempts: QuizAttempt[]
  today?: string
}

/** Ordered "what to study next" list, with a human-readable reason per item. */
export function buildRecommendations(input: RecommendationInput): Recommendation[] {
  const today = input.today ?? todayStr()
  const lp = input.lessonProgress
  const out: Recommendation[] = []

  // 1. Weak topics from real exam/quiz attempts (most recent attempts first).
  const weakCounts = new Map<string, { count: number; lastScorePct: number; lastDate: string }>()
  for (const att of [...input.quizAttempts].sort((a, b) => b.date.localeCompare(a.date))) {
    const pct = att.total ? Math.round((att.score / att.total) * 100) : 0
    for (const w of att.weakTopics) {
      const cur = weakCounts.get(w)
      if (cur) cur.count += 1
      else weakCounts.set(w, { count: 1, lastScorePct: pct, lastDate: att.date })
    }
  }
  for (const [topic, info] of weakCounts) {
    // Weak-topic strings are lesson topic names: find the course that owns it.
    const owner = ALL_COURSES.find((c) => c.topics.includes(topic))
    const prio = owner ? owner.priority : 3
    const p = owner ? getLessonProgress(lp, owner.id, topic) : undefined
    if (p && (p.status === 'completed' || p.status === 'mastered')) continue // already fixed since
    out.push({
      id: `weak:${topic}`,
      kind: 'weak-topic',
      title: owner ? `${owner.title} — ${topic}` : `Revisit: ${topic}`,
      detail: owner ? `${owner.title} · ${topic}` : topic,
      reason: `Weak in ${info.count} recent attempt${info.count > 1 ? 's' : ''} (last score ${info.lastScorePct}% on ${info.lastDate}). Fix it before moving on.`,
      priority: prio,
      minutes: 30,
      courseId: owner?.id,
      lesson: owner ? topic : undefined,
    })
  }

  // 2. Revisions due (SM-2 nextReview <= today), grouped by course so the
  // list stays readable when many cards are due.
  const due = input.flashcards.filter((f) => f.nextReview <= today)
  const dueByCourse = new Map<string, Flashcard[]>()
  for (const f of due) {
    const key = f.courseId ?? 'general'
    const arr = dueByCourse.get(key) ?? []
    arr.push(f)
    dueByCourse.set(key, arr)
  }
  for (const [courseId, cards] of dueByCourse) {
    const course = courseId === 'general' ? undefined : courseById(courseId)
    const topics = [...new Set(cards.map((c) => c.topic))]
    out.push({
      id: `rev:${courseId}`,
      kind: 'revision',
      title: course ? `Revision: ${course.title}` : 'Revision: general cards',
      detail: `${cards.length} card${cards.length > 1 ? 's' : ''} due — ${topics.slice(0, 3).join(', ')}${topics.length > 3 ? '…' : ''}`,
      reason: `${cards.length} flashcard${cards.length > 1 ? 's are' : ' is'} due for spaced review today.`,
      priority: course ? course.priority : 2,
      minutes: Math.min(30, 10 + cards.length * 5),
      courseId: course?.id,
    })
  }

  // 3. Next unmastered lesson per course, in priority order. Courses already
  // started (0% < pct < 100%) come before untouched ones at the same level,
  // so in-flight work is finished before new courses open.
  const courses = [...ALL_COURSES].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority
    const pa = courseProgress(lp, a.id).pct
    const pb = courseProgress(lp, b.id).pct
    const startedA = pa > 0 && pa < 100 ? 0 : 1
    const startedB = pb > 0 && pb < 100 ? 0 : 1
    if (startedA !== startedB) return startedA - startedB
    return pb - pa
  })
  for (const course of courses) {
    const next = nextUnmasteredLesson(lp, course.id)
    if (!next) continue
    const cp = courseProgress(lp, course.id)
    out.push({
      id: `lesson:${course.id}`,
      kind: 'lesson',
      title: `${course.title} — ${next.lesson}`,
      detail: `${course.title} · ${cp.done}/${cp.total} lessons done · ${next.status === 'not-started' ? 'not started yet' : `in progress (${next.status})`}`,
      reason: cp.pct > 0
        ? `Continue ${course.title} (${cp.pct}% done) — next lesson in priority order.`
        : `${course.title} is the next unstarted course at ${priorityName(course.priority)}.`,
      priority: course.priority,
      minutes: 45,
      courseId: course.id,
      lesson: next.lesson,
    })
  }

  // 4. Overdue + due-today tasks (urgent first). These are degree/life work
  // that blocks everything else, so they sort ahead of same-priority lessons.
  const openTasks = input.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled')
  const overdue = openTasks.filter((t) => t.dueDate && t.dueDate < today).sort((a, b) => taskUrgency(a) - taskUrgency(b))
  for (const t of overdue) {
    out.push({
      id: `task:${t.id}`,
      kind: 'task',
      title: t.title,
      detail: `Due ${t.dueDate} · ${t.priority} priority`,
      reason: `Overdue since ${t.dueDate} — clear it before new study.`,
      priority: 1,
      minutes: t.estimatedMinutes ?? 30,
      taskId: t.id,
    })
  }
  const dueToday = openTasks.filter((t) => t.dueDate === today).sort((a, b) => taskUrgency(a) - taskUrgency(b))
  for (const t of dueToday) {
    out.push({
      id: `task:${t.id}`,
      kind: 'task',
      title: t.title,
      detail: `Due today · ${t.priority} priority`,
      reason: 'Due today.',
      priority: 2,
      minutes: t.estimatedMinutes ?? 30,
      taskId: t.id,
    })
  }

  // 5. Pending university assignments, soonest due first (degree = P1).
  const pending = input.assignments
    .filter((a) => a.status === 'pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  for (const a of pending) {
    out.push({
      id: `asg:${a.id}`,
      kind: 'assignment',
      title: `University: ${a.title}`,
      detail: `Due ${a.dueDate}`,
      reason: `Assignment due ${a.dueDate} — degree work comes first (P1).`,
      priority: 1,
      minutes: 45,
      assignmentId: a.id,
    })
  }

  // 6. Unattempted coding exercises (cap: first 3, lowest-hanging practice).
  const openEx = input.exercises.filter((e) => e.status === 'not-started').slice(0, 3)
  for (const e of openEx) {
    const course = e.courseId ? courseById(e.courseId) : undefined
    out.push({
      id: `ex:${e.id}`,
      kind: 'exercise',
      title: `Practice: ${e.title}`,
      detail: `${e.kind.toUpperCase()} · ${e.difficulty}${course ? ` · ${course.title}` : ''}`,
      reason: 'Hands-on practice — mastery needs implementation, not just reading.',
      priority: course ? course.priority : 2,
      minutes: 30,
      exerciseId: e.id,
    })
  }

  // Sort: priority engine level first, then urgency within a level.
  const urgency: Record<RecommendationKind, number> = {
    'weak-topic': 0, task: 1, revision: 2, assignment: 3, lesson: 4, exercise: 5,
  }
  return out.sort((a, b) => a.priority - b.priority || urgency[a.kind] - urgency[b.kind])
}

// ---------- Day-plan generation ----------

export function toMin(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

export function toStr(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function blockMinutes(b: PlanBlock): number {
  return Math.max(0, toMin(b.end) - toMin(b.start))
}

function kindFor(rec: Recommendation): string {
  switch (rec.kind) {
    case 'lesson': return 'study'
    case 'weak-topic': return 'revision'
    case 'revision': return 'revision'
    case 'task': return 'task'
    case 'assignment': return 'university'
    case 'exercise': return 'coding'
  }
}

export interface PlanGenInput extends RecommendationInput {
  date: string
  targetMinutes: number
  existingBlocks: PlanBlock[]
}

/**
 * Build time blocks for one day from real recommendations.
 * Rules: a manually confirmed block is NEVER moved, edited or deleted —
 * generated blocks are placed only in the free gaps around them, starting
 * 06:00 and ending by 23:00, until the daily target (minus confirmed
 * minutes) is filled. Returns blocks to add (generated, unconfirmed).
 */
export function generateDayPlan(input: PlanGenInput): Omit<PlanBlock, 'id'>[] {
  const confirmed = input.existingBlocks
    .filter((b) => b.confirmed)
    .sort((a, b) => a.start.localeCompare(b.start))
  const confirmedMin = confirmed.reduce((n, b) => n + blockMinutes(b), 0)
  let remaining = input.targetMinutes - confirmedMin
  if (remaining <= 0) return []

  const busy: { start: number; end: number }[] = confirmed.map((b) => ({ start: toMin(b.start), end: toMin(b.end) }))
  const placed: Omit<PlanBlock, 'id'>[] = []
  const DAY_START = 6 * 60
  const DAY_END = 23 * 60

  const findSlot = (len: number): { start: number; end: number } | null => {
    const all = [...busy, ...placed.map((p) => ({ start: toMin(p.start), end: toMin(p.end) }))]
      .sort((a, b) => a.start - b.start)
    let cursor = DAY_START
    for (const iv of all) {
      if (iv.start - cursor >= len) return { start: cursor, end: cursor + len }
      cursor = Math.max(cursor, iv.end)
    }
    if (DAY_END - cursor >= len) return { start: cursor, end: cursor + len }
    return null
  }

  for (const rec of buildRecommendations(input)) {
    if (remaining <= 0) break
    const len = Math.min(rec.minutes, remaining)
    if (len < 10) continue // too small a slot to be useful
    const slot = findSlot(len)
    if (!slot) break // day is full
    placed.push({
      date: input.date,
      start: toStr(slot.start),
      end: toStr(slot.end),
      title: rec.title,
      kind: kindFor(rec),
      confirmed: false,
      done: false,
      generated: true,
    })
    remaining -= len
  }
  return placed
}

// ---------- Week view ----------

export interface DaySummary {
  date: string
  planned: number
  actual: number
  done: number
  total: number
  focus: string
}

/** Next 7 days: real block totals per day + one rotating "focus" item. */
export function weekSummary(
  blocks: PlanBlock[],
  recommendations: Recommendation[],
  startDate = todayStr(),
  days = 7,
): DaySummary[] {
  const out: DaySummary[] = []
  const base = new Date(`${startDate}T00:00:00`)
  for (let i = 0; i < days; i++) {
    const d = new Date(base)
    d.setDate(d.getDate() + i)
    const date = d.toISOString().slice(0, 10)
    const dayBlocks = blocks.filter((b) => b.date === date)
    const focus = recommendations.length ? recommendations[i % recommendations.length].title : 'No recommendations — add a task or start a course.'
    out.push({
      date,
      planned: dayBlocks.reduce((n, b) => n + blockMinutes(b), 0),
      actual: dayBlocks.reduce((n, b) => n + (b.actualMinutes ?? 0), 0),
      done: dayBlocks.filter((b) => b.done).length,
      total: dayBlocks.length,
      focus,
    })
  }
  return out
}
