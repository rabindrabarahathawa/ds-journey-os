import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, CalendarDays, Flame, Play, RefreshCw, StickyNote, Timer, TrendingUp } from 'lucide-react'
import { ALL_COURSES, TRACKS, TOTAL_LESSONS } from '../data/curriculum'
import { videoForLesson } from '../data/lessonVideos'
import { useStore } from '../lib/store'
import { courseProgress, fmtMinutes, overallProgress, todayStr } from '../lib/utils'
import { Badge, Btn, Card, EmptyState, ProgressBar } from '../components/ui'
import { VideoPlayer } from '../components/VideoPlayer'

const PRIORITY_WEIGHT: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 }

/** One restrained colour per track — used only for the progress strip. */
const TRACK_COLORS: Record<string, string> = {
  A: '#2f54eb', B: '#0e7490', C: '#0369a1', D: '#6d28d9', E: '#be185d',
  F: '#b45309', G: '#15803d', H: '#334155', I: '#7c3aed',
}

function dayLabel(d: Date): string {
  return d.toLocaleDateString('en-GB', { weekday: 'short' })
}

/**
 * Dashboard — still deliberately simple at its core: Today is 3 things only.
 * Phase 6 adds, around that core, a track strip, a real 7-day activity bar,
 * a streak + focus ring, a journey-to-2030 graphic, and a continue-learning
 * card with the next lesson's real video thumbnail. Every number comes from
 * the store; nothing here is invented.
 */
export default function Dashboard() {
  const s = useStore()
  const ov = overallProgress(s.lessonProgress)
  const today = todayStr()
  const [showVideo, setShowVideo] = useState(false)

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
  const focusPct = s.settings.dailyTargetMinutes > 0
    ? Math.min(100, Math.round((focusToday / s.settings.dailyTargetMinutes) * 100))
    : 0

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
  const nextVideo = nextCourse && nextLesson ? videoForLesson(nextCourse.id, nextLesson) : undefined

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

  // Track progress strip — real % per track from lesson progress.
  const trackStats = TRACKS.map((t) => {
    let done = 0, total = 0, mastered = 0
    for (const c of t.courses) {
      const p = courseProgress(s.lessonProgress, c.id)
      done += p.done; total += p.total; mastered += p.mastered
    }
    return { track: t, done, total, mastered, pct: total ? Math.round((done / total) * 100) : 0 }
  })

  // Weekly activity — last 7 days from real focus sessions, lesson
  // completions (by updatedAt) and quiz attempts. One bar per day.
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    const key = d.toISOString().slice(0, 10)
    const minutes = s.focusSessions
      .filter((f) => f.startedAt.slice(0, 10) === key)
      .reduce((n, f) => n + f.minutes, 0)
    const lessons = Object.values(s.lessonProgress).filter(
      (p) => p.updatedAt.slice(0, 10) === key && (p.status === 'completed' || p.status === 'mastered'),
    ).length
    const quizzes = s.quizAttempts.filter((a) => a.date.slice(0, 10) === key).length
    return { key, label: key === today ? 'Today' : dayLabel(d), minutes, lessons, quizzes }
  })
  const maxActivity = Math.max(1, ...week.map((d) => d.minutes + d.lessons * 25 + d.quizzes * 15))
  const weekMinutes = week.reduce((n, d) => n + d.minutes, 0)
  const weekLessons = week.reduce((n, d) => n + d.lessons, 0)

  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'

  // Focus ring geometry.
  const R = 26
  const CIRC = 2 * Math.PI * R

  return (
    <div className="mx-auto max-w-3xl">
      <header className="anim-fade-up mb-6">
        <h1 className="text-2xl font-bold tracking-tight">{greeting}, Rabindra</h1>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Data Science is your foundation. AI Engineering is your specialization.
        </p>
      </header>

      {/* Streak + focus today — visual ring, real numbers only. */}
      <div className="anim-fade-up mb-6 flex flex-wrap items-center gap-5 rounded-xl border bg-[var(--surface)] px-4 py-4" style={{ animationDelay: '60ms' }}>
        <div className="flex items-center gap-3">
          <svg width="64" height="64" viewBox="0 0 64 64" role="img" aria-label={`Focus today ${focusPct}% of target`}>
            <circle cx="32" cy="32" r={R} fill="none" stroke="var(--surface-muted)" strokeWidth="6" />
            <circle
              cx="32" cy="32" r={R} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round"
              strokeDasharray={CIRC} strokeDashoffset={CIRC * (1 - focusPct / 100)}
              transform="rotate(-90 32 32)"
              className="anim-ring"
              style={{ ['--ring-c' as string]: CIRC, ['--ring-off' as string]: CIRC * (1 - focusPct / 100) }}
            />
            <text x="32" y="36" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">{focusPct}%</text>
          </svg>
          <div>
            <p className="flex items-center gap-1.5 text-sm font-medium"><Timer size={15} className="text-[var(--accent)]" /> Focus today</p>
            <p className="text-sm text-[var(--muted)]"><strong className="text-[var(--text)]">{fmtMinutes(focusToday)}</strong> of {fmtMinutes(s.settings.dailyTargetMinutes)} target</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-orange-50 text-orange-600 dark:bg-orange-950/40 dark:text-orange-300">
            <Flame size={20} />
          </span>
          <div>
            <p className="text-sm font-medium"><strong>{streak}</strong> day{streak === 1 ? '' : 's'} in a row</p>
            <p className="text-xs text-[var(--muted)]">{streak > 0 ? 'Keep the chain going — one focus session a day.' : 'No streak yet — one focus session starts it.'}</p>
          </div>
        </div>
        <span className="ml-auto text-sm text-[var(--muted)]">
          Overall <strong className="text-[var(--text)]">{ov.pct}%</strong> · {ov.done}/{ov.total} lessons · {ov.mastered} mastered
        </span>
      </div>

      {/* Track progress strip — 9 tracks, colour-coded, real %. */}
      <section aria-label="Progress by track" className="anim-fade-up mb-6" style={{ animationDelay: '120ms' }}>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Progress by track</h2>
          <Link to="/analytics" className="text-xs text-[var(--accent)] hover:underline">Full analytics →</Link>
        </div>
        <Card className="hover-lift">
          <ul className="space-y-2.5">
            {trackStats.map(({ track, done, total, pct }) => (
              <li key={track.id} className="flex items-center gap-3">
                <span className="w-36 shrink-0 truncate text-xs font-medium" title={track.title}>
                  <span className="mr-1.5 inline-block h-2.5 w-2.5 rounded-sm" style={{ background: TRACK_COLORS[track.id] }} />
                  {track.label} · {track.title}
                </span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <span className="anim-bar block h-full rounded-full" style={{ width: `${pct}%`, background: TRACK_COLORS[track.id], animationDelay: '200ms' }} />
                </span>
                <span className="w-20 shrink-0 text-right text-xs text-[var(--muted)]">{pct}% · {done}/{total}</span>
              </li>
            ))}
          </ul>
        </Card>
      </section>

      {/* Today's 3 priorities — nothing else competes for attention. */}
      <section aria-label="Today's priorities" className="anim-fade-up mb-6" style={{ animationDelay: '180ms' }}>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Today — 3 things only</h2>
        <ol className="space-y-3">
          <li>
            <Card className="hover-lift">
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
            <Card className="hover-lift">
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
            <Card className="hover-lift">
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

      {/* Continue learning — next lesson + its real video thumbnail. */}
      {nextCourse && nextLesson ? (
        <Card className="anim-fade-up mb-6 border-[var(--accent)] hover-lift" >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
                <BookOpen size={14} className="text-[var(--accent)]" /> Continue learning
              </p>
              <p className="mt-1 text-lg font-semibold leading-snug">{nextCourse.title}</p>
              <p className="text-sm text-[var(--muted)]">Next lesson: {nextLesson}</p>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone="blue">Priority P{nextCourse.priority}</Badge>
                <Badge>Track {nextCourse.track}</Badge>
              </div>
              <div className="mt-4">
                <ProgressBar value={courseProgress(s.lessonProgress, nextCourse.id).pct} />
                <p className="mt-1.5 text-xs text-[var(--muted)]">{courseProgress(s.lessonProgress, nextCourse.id).pct}% of this course complete</p>
              </div>
            </div>
            <div className="w-full sm:w-56">
              {nextVideo ? (
                showVideo ? (
                  <VideoPlayer video={nextVideo} compact />
                ) : (
                  <button onClick={() => setShowVideo(true)} className="group relative block w-full overflow-hidden rounded-xl border text-left" aria-label={`Play video: ${nextVideo.title}`}>
                    <img
                      src={`https://i.ytimg.com/vi/${nextVideo.youtubeId}/mqdefault.jpg`}
                      alt={nextVideo.title}
                      loading="lazy"
                      className="aspect-video w-full object-cover transition group-hover:scale-[1.03]"
                    />
                    <span className="absolute inset-0 flex items-center justify-center bg-black/25 transition group-hover:bg-black/35">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-600 text-white shadow-lg">
                        <Play size={18} fill="currentColor" />
                      </span>
                    </span>
                    {nextVideo.duration ? <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">{nextVideo.duration}</span> : null}
                  </button>
                )
              ) : (
                <p className="rounded-xl border border-dashed p-3 text-xs text-[var(--muted)]">No verified video for this lesson yet — it is listed as video-pending, never faked. Watch the course video in the lesson view instead.</p>
              )}
              {nextVideo && !showVideo ? <p className="mt-1.5 truncate text-xs text-[var(--muted)]">{nextVideo.channel} — {nextVideo.title}</p> : null}
            </div>
          </div>
          <div className="mt-4">
            <Link to={`/courses/${nextCourse.id}`}><Btn>Continue <ArrowRight size={15} /></Btn></Link>
          </div>
        </Card>
      ) : (
        <EmptyState
          title="Ready to start?"
          body="No course is in progress yet. Start with Track A — Programming Fundamentals — and your next lesson will appear here."
          action={<Link to="/curriculum"><Btn>Browse the curriculum</Btn></Link>}
        />
      )}

      {/* Weekly activity — last 7 days, real focus + lessons + quizzes. */}
      <section aria-label="This week" className="anim-fade-up mb-6" style={{ animationDelay: '240ms' }}>
        <div className="mb-2 flex items-baseline justify-between">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
            <TrendingUp size={14} /> This week
          </h2>
          <span className="text-xs text-[var(--muted)]">{fmtMinutes(weekMinutes)} focused · {weekLessons} lesson{weekLessons === 1 ? '' : 's'} completed</span>
        </div>
        <Card className="hover-lift">
          <div className="flex h-28 items-end gap-2">
            {week.map((d, i) => {
              const activity = d.minutes + d.lessons * 25 + d.quizzes * 15
              const h = Math.max(activity === 0 ? 2 : 8, Math.round((activity / maxActivity) * 100))
              return (
                <div key={d.key} className="flex flex-1 flex-col items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--muted)]">{d.minutes > 0 ? fmtMinutes(d.minutes) : d.lessons > 0 || d.quizzes > 0 ? `${d.lessons}L${d.quizzes > 0 ? ` · ${d.quizzes}Q` : ''}` : '—'}</span>
                  <div
                    className={`anim-bar-rise w-full max-w-10 rounded-t-md ${d.key === today ? 'bg-[var(--accent)]' : 'bg-[var(--accent-soft)]'}`}
                    style={{ height: `${h}%`, animationDelay: `${i * 60}ms` }}
                    title={`${d.label}: ${fmtMinutes(d.minutes)} focus, ${d.lessons} lesson(s) completed, ${d.quizzes} quiz attempt(s)`}
                  />
                  <span className={`text-[11px] ${d.key === today ? 'font-semibold text-[var(--accent)]' : 'text-[var(--muted)]'}`}>{d.label}</span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">Bars combine focus minutes, lessons completed and quiz attempts — all from your real activity, never a target line.</p>
        </Card>
      </section>

      {/* Journey to 2030 — SVG timeline, dot placed by real overall progress. */}
      <section aria-label="Journey to 2030" className="anim-fade-up mb-6" style={{ animationDelay: '300ms' }}>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Journey to {s.settings.targetJobYear}</h2>
        <Card className="hover-lift">
          <svg viewBox="0 0 640 118" className="w-full" role="img" aria-label={`Journey progress: ${ov.pct}% of ${TOTAL_LESSONS} lessons complete`}>
            {/* track line */}
            <line x1="24" y1="52" x2="616" y2="52" stroke="var(--surface-muted)" strokeWidth="6" strokeLinecap="round" />
            <line x1="24" y1="52" x2={24 + (616 - 24) * (ov.pct / 100)} y2="52" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round" />
            {/* year nodes */}
            {[
              { x: 24, year: '2026', label: 'Start', sub: 'Foundations' },
              { x: 172, year: '2027', label: 'DS + ML', sub: 'Core skills' },
              { x: 320, year: '2028', label: 'DL + AI Eng', sub: 'Specialization' },
              { x: 468, year: '2029', label: 'Production', sub: 'Interviews' },
              { x: 616, year: String(s.settings.targetJobYear), label: 'Job-ready', sub: 'AI Engineer' },
            ].map((n) => (
              <g key={n.year}>
                <circle cx={n.x} cy="52" r="7" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2.5" />
                <text x={n.x} y="30" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text)">{n.year}</text>
                <text x={n.x} y="80" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text)">{n.label}</text>
                <text x={n.x} y="96" textAnchor="middle" fontSize="10" fill="var(--muted)">{n.sub}</text>
              </g>
            ))}
            {/* you-are-here marker */}
            <g transform={`translate(${24 + (616 - 24) * (ov.pct / 100)}, 52)`}>
              <circle r="11" fill="var(--accent)" opacity="0.18" />
              <circle r="5.5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
            </g>
          </svg>
          <p className="mt-1 text-center text-xs text-[var(--muted)]">
            You are here — <strong className="text-[var(--text)]">{ov.pct}%</strong> of {TOTAL_LESSONS} lessons · {ov.done} done, {ov.mastered} mastered with evidence · Senior AI Engineer by {s.settings.targetSeniorYear}
          </p>
        </Card>
      </section>

      {/* Four quick actions, max. */}
      <section aria-label="Quick actions" className="anim-fade-up" style={{ animationDelay: '360ms' }}>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">Quick actions</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link to="/focus" className="hover-lift rounded-xl border bg-[var(--surface)] p-4">
            <Timer size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Start focus</p>
            <p className="text-xs text-[var(--muted)]">Pomodoro · deep work</p>
          </Link>
          <Link to="/planner" className="hover-lift rounded-xl border bg-[var(--surface)] p-4">
            <CalendarDays size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Plan today</p>
            <p className="text-xs text-[var(--muted)]">Time blocks · tasks</p>
          </Link>
          <Link to="/revision" className="hover-lift rounded-xl border bg-[var(--surface)] p-4">
            <RefreshCw size={18} className="text-[var(--accent)]" />
            <p className="mt-2 text-sm font-medium">Revision</p>
            <p className="text-xs text-[var(--muted)]">{dueCards.length} due today</p>
          </Link>
          <Link to="/notes" className="hover-lift rounded-xl border bg-[var(--surface)] p-4">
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
