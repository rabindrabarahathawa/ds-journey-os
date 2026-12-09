import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, Flame, RefreshCw, StickyNote, Timer } from 'lucide-react'
import { ALL_COURSES } from '../data/curriculum'
import { useStore } from '../lib/store'
import { courseProgress, fmtMinutes, overallProgress, todayStr } from '../lib/utils'
import { Badge, Btn, Card, EmptyState, ProgressBar } from '../components/ui'

const PRIORITY_WEIGHT: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

/**
 * Dashboard — kept deliberately simple. One screen, one decision:
 * what do I do next? Everything detailed (charts, weekly stats, career
 * timeline) lives on the Analytics / Career pages, not here.
 */
export default function Dashboard() {
  const s = useStore()
  const ov = overallProgress(s.lessonProgress)
  const today = todayStr()

  // Focus today + streak (consecutive days with at least one focus session).
  const focusToday = s.focusSessions
    .filter((f) => f.startedAt.slice(0, 10) === today)
    .reduce((n, f) => n + f.minutes, 0)
  const daySet = new Set(s.focusSessions.map((f) => f.startedAt.slice(0, 10)))
  let streak = 0
  const cursor = new Date()
  if (!daySet.has(today)) cursor.setDate(cursor.getDate() - 1)
  while (daySet.has(cursor.toISOString().slice(0, 10))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }

  // Next lesson, by priority order: in-progress course first, else Priority 1.
  const inProgress = ALL_COURSES.filter((c) => {
    const p = courseProgress(s.lessonProgress, c.id)
    return p.pct > 0 && p.pct < 100
  })
  const nextCourse = inProgress[0] ?? ALL_COURSES.find((c) => c.priority === 1)
  const nextLesson = nextCourse
    ? nextCourse.topics.find((t) => {
        const p = s.lessonProgress[`${nextCourse.id}::${t}`]
        return !p || p.status === 'not-started'
      }) ?? nextCourse.topics[0]
    : undefined

  // Revision due today, oldest first.
  const dueCards = s.flashcards
    .filter((f) => f.nextReview <= today)
    .sort((a, b) => a.nextReview.localeCompare(b.nextReview))

  // Top open task: highest priority, then earliest due date.
  const topTask = s.tasks
    .filter((t) => t.status === 'todo' || t.status === 'in-progress')
    .sort((a, b) => {
      const w = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority]
      if (w !== 0) return w
      return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
    })[0]

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  return (
    <div className="mx-auto max-w-3xl">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{greeting}, Rabindra</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Data Science is your foundation. AI Engineering is your specialization.
        </p>
      </header>

      {/* At a glance — one quiet line, no chart wall. */}
      <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-xl border bg-[var(--surface)] px-4 py-3 text-sm">
        <span className="flex items-center gap-1.5">
          <Timer size={15} className="text-[var(--accent)]" />
          Focus today <strong>{fmtMinutes(focusToday)}</strong>
          <span className="text-[var(--muted)]">/ {fmtMinutes(s.settings.dailyTargetMinutes)} target</span>
        </span>
        <span className="flex items-center gap-1.5">
          <Flame size={15} className="text-[var(--accent)]" />
          <strong>{streak}</strong> day{streak === 1 ? '' : 's'} in a row
        </span>
        <span className="text-[var(--muted)]">
          Overall <strong className="text-[var(--text)]">{ov.pct}%</strong> · {ov.mastered} mastered with evidence
        </span>
        <Link to="/analytics" className="ml-auto text-[var(--accent)] hover:underline">Full analytics →</Link>
      </div>

      {/* Today's 3 priorities — nothing else competes for attention. */}
      <section aria-label="Today's priorities" className="mb-6">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Today — 3 things only</h2>
        <ol className="space-y-3">
          <li>
            <Card>
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] font-semibold text-[var(--accent)]">1</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Learn</p>
                  {nextCourse && nextLesson ? (
                    <>
                      <p className="mt-0.5 font-medium">{nextCourse.title} — {nextLesson}</p>
                      <p className="mt-0.5 text-sm text-[var(--muted)]">Priority P{nextCourse.priority} · Track {nextCourse.track} · {courseProgress(s.lessonProgress, nextCourse.id).pct}% complete</p>
                    </>
                  ) : (
                    <p className="mt-0.5 font-medium">Start with Track A — Programming Fundamentals.</p>
                  )}
                </div>
                {nextCourse ? <Link to={`/courses/${nextCourse.id}`}><Btn variant="outline">Open <ArrowRight size={14} /></Btn></Link> : null}
              </div>
            </Card>
          </li>
          <li>
            <Card>
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] font-semibold text-[var(--accent)]">2</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Revise</p>
                  {dueCards.length > 0 ? (
                    <>
                      <p className="mt-0.5 font-medium">{dueCards.length} card{dueCards.length === 1 ? '' : 's'} due today — first up: {dueCards[0].topic}</p>
                      <p className="mt-0.5 text-sm text-[var(--muted)]">Spaced repetition, Day 1 / 3 / 7 / 14 / 30 / 60.</p>
                    </>
                  ) : (
                    <p className="mt-0.5 font-medium">Nothing due for revision today — you&rsquo;re clear.</p>
                  )}
                </div>
                <Link to="/revision"><Btn variant="outline">Revise <ArrowRight size={14} /></Btn></Link>
              </div>
            </Card>
          </li>
          <li>
            <Card>
              <div className="flex items-start gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] font-semibold text-[var(--accent)]">3</span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">Do</p>
                  {topTask ? (
                    <>
                      <p className="mt-0.5 font-medium">{topTask.title}</p>
                      <p className="mt-0.5 text-sm text-[var(--muted)]">
                        {topTask.priority} priority{topTask.dueDate ? ` · due ${topTask.dueDate}` : ''}{topTask.estimatedMinutes ? ` · ~${topTask.estimatedMinutes} min` : ''}
                      </p>
                    </>
                  ) : (
                    <p className="mt-0.5 font-medium">No open tasks — add one in the Study Planner.</p>
                  )}
                </div>
                <Link to="/planner"><Btn variant="outline">Planner <ArrowRight size={14} /></Btn></Link>
              </div>
            </Card>
          </li>
        </ol>
      </section>

      {/* Continue learning — the one big card. */}
      {nextCourse && nextLesson ? (
        <Card className="mb-6 border-[var(--accent)]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                <BookOpen size={14} className="text-[var(--accent)]" /> Continue learning
              </p>
              <p className="mt-1 text-lg font-semibold leading-snug">{nextCourse.title}</p>
              <p className="text-sm text-[var(--muted)]">Next lesson: {nextLesson}</p>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone="blue">Priority P{nextCourse.priority}</Badge>
                <Badge>Track {nextCourse.track}</Badge>
              </div>
            </div>
            <Link to={`/courses/${nextCourse.id}`}><Btn>Continue <ArrowRight size={15} /></Btn></Link>
          </div>
          <div className="mt-4">
            <ProgressBar value={courseProgress(s.lessonProgress, nextCourse.id).pct} />
            <p className="mt-1.5 text-xs text-[var(--muted)]">{courseProgress(s.lessonProgress, nextCourse.id).pct}% of this course complete</p>
          </div>
        </Card>
      ) : (
        <EmptyState
          title="Ready to start?"
          body="No course is in progress yet. Start with Track A — Programming Fundamentals — and your next lesson will appear here."
          action={<Link to="/curriculum"><Btn>Browse the curriculum</Btn></Link>}
        />
      )}

      {/* Four quick actions, max. */}
      <section aria-label="Quick actions">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link to="/focus" className="rounded-xl border bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
            <Timer size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Start focus</p>
            <p className="text-xs text-[var(--muted)]">Pomodoro · deep work</p>
          </Link>
          <Link to="/planner" className="rounded-xl border bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
            <CalendarDays size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Plan today</p>
            <p className="text-xs text-[var(--muted)]">Time blocks · tasks</p>
          </Link>
          <Link to="/revision" className="rounded-xl border bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
            <RefreshCw size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Revision</p>
            <p className="text-xs text-[var(--muted)]">{dueCards.length} due today</p>
          </Link>
          <Link to="/notes" className="rounded-xl border bg-[var(--surface)] p-4 hover:border-[var(--accent)]">
            <StickyNote size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">New note</p>
            <p className="text-xs text-[var(--muted)]">Capture what you learn</p>
          </Link>
        </div>
      </section>

      <p className="mt-8 text-center text-xs text-[var(--muted)]">
        Job-ready by {s.settings.targetJobYear} · Senior AI Engineer by {s.settings.targetSeniorYear} — dates are goals, not guarantees.
      </p>
    </div>
  )
}
