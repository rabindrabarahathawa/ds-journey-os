import { useMemo } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { ALL_COURSES, TRACKS } from '../data/curriculum'
import { useStore } from '../lib/store'
import { courseProgress, fmtMinutes, overallProgress } from '../lib/utils'
import { Card, Crumb, EmptyState, SectionTitle, Stat } from '../components/ui'

const ACCENT = '#2f54eb'

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10)
}

/** Current + longest streak (consecutive days with any real activity). */
function streaks(activityDates: Set<string>): { current: number; longest: number } {
  if (activityDates.size === 0) return { current: 0, longest: 0 }
  const sorted = [...activityDates].sort()
  let longest = 1
  let run = 1
  for (let i = 1; i < sorted.length; i++) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00Z`)
    const cur = new Date(`${sorted[i]}T00:00:00Z`)
    const diff = Math.round((cur.getTime() - prev.getTime()) / 86400000)
    if (diff === 1) { run++; longest = Math.max(longest, run) } else if (diff > 1) { run = 1 }
  }
  // Current streak: count back from today (or yesterday if today is inactive).
  let current = 0
  const d = new Date()
  if (!activityDates.has(dayKey(d))) d.setDate(d.getDate() - 1)
  while (activityDates.has(dayKey(d))) { current++; d.setDate(d.getDate() - 1) }
  return { current, longest }
}

export default function AnalyticsPage() {
  const s = useStore()
  const ov = overallProgress(s.lessonProgress)

  // ---- Focus minutes per day, last 14 days (real sessions only) ----
  const days14 = useMemo(() => {
    const rows: { day: string; label: string; minutes: number }[] = []
    for (let i = 13; i >= 0; i--) {
      const d = new Date()
      d.setDate(d.getDate() - i)
      const key = dayKey(d)
      const mins = s.focusSessions.filter((f) => f.startedAt.slice(0, 10) === key).reduce((n, f) => n + f.minutes, 0)
      rows.push({ day: key, label: d.toLocaleDateString('en', { month: 'short', day: 'numeric' }), minutes: mins })
    }
    return rows
  }, [s.focusSessions])
  const totalFocus = s.focusSessions.reduce((n, f) => n + f.minutes, 0)
  const focus14 = days14.reduce((n, d) => n + d.minutes, 0)
  const activeDays14 = days14.filter((d) => d.minutes > 0).length

  // ---- Lessons completed / mastered per track ----
  const byTrack = useMemo(() => TRACKS.map((t) => {
    let done = 0
    let mastered = 0
    let total = 0
    for (const c of t.courses) {
      const p = courseProgress(s.lessonProgress, c.id)
      done += p.done; mastered += p.mastered; total += c.topics.length
    }
    return { name: `Track ${t.id}`, title: t.title, completed: done, mastered, total }
  }), [s.lessonProgress])
  const masteryByTrack = useMemo(() => byTrack.map((t) => ({
    name: t.name, pct: t.total ? Math.round((t.mastered / t.total) * 100) : 0, mastered: t.mastered, total: t.total,
  })), [byTrack])

  // ---- Exam scores over time (real attempts, chronological) ----
  const examSeries = useMemo(() => s.quizAttempts
    .filter((a) => a.total > 0)
    .map((a) => ({ date: a.date.slice(0, 10), title: a.quizTitle, pct: Math.round((a.score / a.total) * 100), score: a.score, total: a.total }))
    .sort((x, y) => x.date.localeCompare(y.date) || x.title.localeCompare(y.title)),
  [s.quizAttempts])
  const avgAcc = examSeries.length ? Math.round(examSeries.reduce((n, a) => n + a.pct, 0) / examSeries.length) : 0
  const bestAcc = examSeries.length ? Math.max(...examSeries.map((a) => a.pct)) : 0

  // ---- Streak from every real activity record ----
  const activity = useMemo(() => {
    const set = new Set<string>()
    for (const f of s.focusSessions) set.add(f.startedAt.slice(0, 10))
    for (const a of s.quizAttempts) set.add(a.date.slice(0, 10))
    for (const p of Object.values(s.lessonProgress)) set.add(p.updatedAt.slice(0, 10))
    return set
  }, [s.focusSessions, s.quizAttempts, s.lessonProgress])
  const { current: streak, longest: longestStreak } = useMemo(() => streaks(activity), [activity])

  // ---- Focus by time of day + course mix (real sessions / progress only) ----
  const focusByHour = useMemo(() => {
    const buckets = Array.from({ length: 6 }, (_, i) => ({ label: `${i * 4}:00–${i * 4 + 4}:00`, minutes: 0 }))
    for (const f of s.focusSessions) {
      const h = Number(f.startedAt.slice(11, 13))
      if (!Number.isNaN(h)) buckets[Math.floor(h / 4)].minutes += f.minutes
    }
    return buckets
  }, [s.focusSessions])
  const bestBlock = focusByHour.reduce((a, b) => (b.minutes > a.minutes ? b : a))
  const completedTasks = s.tasks.filter((t) => t.status === 'done').length
  const weakest = [...new Set(s.quizAttempts.flatMap((a) => a.weakTopics))].slice(0, 5)
  const masteredSkills = s.skills.filter((x) => x.level >= 4 && x.evidence.length > 0).length
  const courseMix = [
    { name: 'Completed courses', value: ALL_COURSES.filter((c) => courseProgress(s.lessonProgress, c.id).pct === 100).length },
    { name: 'In progress', value: ALL_COURSES.filter((c) => { const p = courseProgress(s.lessonProgress, c.id); return p.pct > 0 && p.pct < 100 }).length },
    { name: 'Not started', value: ALL_COURSES.filter((c) => courseProgress(s.lessonProgress, c.id).pct === 0).length },
  ]

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Analytics' }]} />
      <SectionTitle title="Analytics — calculated from your real records" sub="Every number below comes from your data. Empty data shows an honest empty state, never invented activity." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Current streak" value={streak === 0 ? '0 days' : `${streak} day${streak === 1 ? '' : 's'}`} sub={`longest: ${longestStreak} day${longestStreak === 1 ? '' : 's'} · focus, quiz or lesson activity`} />
        <Stat label="Total learning time" value={fmtMinutes(totalFocus)} sub={`${fmtMinutes(focus14)} in the last 14 days · ${activeDays14}/14 active days`} />
        <Stat label="Lessons completed" value={`${ov.done} / ${ov.total}`} sub={`${ov.mastered} mastered with all 5 evidence checks`} />
        <Stat label="Exam accuracy" value={examSeries.length ? `${avgAcc}%` : '—'} sub={`${examSeries.length} attempt${examSeries.length === 1 ? '' : 's'}${examSeries.length ? ` · best ${bestAcc}%` : ' · take a quiz to see scores here'}`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title="Lessons completed / mastered per track" sub="Completed = status completed or mastered. Mastered = completed + all 5 evidence checks." />
          {ov.done === 0 && ov.mastered === 0 ? (
            <EmptyState title="No lessons completed yet" body="Complete a lesson from any course and this chart fills in — one bar per track, completed vs mastered." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={byTrack}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis allowDecimals={false} /><Tooltip formatter={(v, name) => [v, name === 'completed' ? 'Completed lessons' : 'Mastered lessons']} /><Legend />
                <Bar dataKey="completed" fill={ACCENT} name="Completed" />
                <Bar dataKey="mastered" fill="#10b981" name="Mastered" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <SectionTitle title="Focus minutes — last 14 days" sub="From recorded Focus Room sessions only." />
          {totalFocus === 0 ? (
            <EmptyState title="No focus sessions yet" body="Run a Focus Room session and your daily minutes will appear here for the last 14 days." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={days14}>
                <CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" interval={1} /><YAxis allowDecimals={false} /><Tooltip formatter={(v) => [`${v} min`, 'Focus minutes']} />
                <Bar dataKey="minutes" fill={ACCENT} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <SectionTitle title="Exam scores over time" sub="Each point is one real quiz / exam attempt, in the order taken." />
          {examSeries.length === 0 ? (
            <EmptyState title="No exam attempts yet" body="Take a lesson quiz, course exam or track mock from the Assessments page — your score history will plot here." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={examSeries}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} />
                <Tooltip formatter={(v, _name, props) => [`${v}% (${props.payload.score}/${props.payload.total})`, props.payload.title]} labelFormatter={(d) => `Attempt on ${d}`} />
                <Line type="monotone" dataKey="pct" stroke={ACCENT} strokeWidth={2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <SectionTitle title="Mastery by track (%)" sub="Share of each track's lessons mastered with full evidence." />
          {ov.mastered === 0 ? (
            <EmptyState title="No mastered lessons yet" body="Mastery needs all 5 evidence checks on a lesson (understanding, practice, assessment, revision, implementation). Master one and this chart starts moving." />
          ) : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={masteryByTrack} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" /><XAxis type="number" domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} /><YAxis type="category" dataKey="name" width={70} />
                <Tooltip formatter={(v, _n, props) => [`${v}% (${props.payload.mastered}/${props.payload.total} lessons)`, 'Mastered']} />
                <Bar dataKey="pct" fill="#10b981" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <SectionTitle title="When do you focus best?" sub="Focus minutes by time of day — from your real sessions." />
          {totalFocus === 0 ? (
            <EmptyState title="No data yet" body="Focus sessions will reveal your most productive time block here." />
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={focusByHour}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="label" /><YAxis allowDecimals={false} /><Tooltip formatter={(v) => [`${v} min`, 'Focus minutes']} /><Line type="monotone" dataKey="minutes" stroke={ACCENT} strokeWidth={2} /></LineChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card>
          <SectionTitle title="Course completion mix" sub="All 175 courses, by real lesson progress." />
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={courseMix} dataKey="value" nameKey="name" outerRadius={80} label>
                <Cell fill={ACCENT} /><Cell fill="#f59e0b" /><Cell fill="#d6d3d1" />
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      <Card className="mt-4">
        <SectionTitle title="Productivity intelligence" sub="Evidence-based patterns from your history — not generic motivation." />
        <ul className="space-y-1 text-sm">
          <li>• Current streak: <strong>{streak} day{streak === 1 ? '' : 's'}</strong> (longest {longestStreak}). A day counts when you record a focus session, a quiz attempt, or a lesson update.</li>
          <li>• Tasks completed: <strong>{completedTasks} / {s.tasks.length}</strong>.</li>
          <li>• Skills at Advanced/Professional with evidence: <strong>{masteredSkills}</strong> of {s.skills.length}.</li>
          <li>• Weakest topics from assessments: <strong>{weakest.length ? weakest.join(', ') : 'none recorded yet'}</strong>.</li>
          <li>• Most productive time block: <strong>{bestBlock.label}</strong> ({bestBlock.minutes} min recorded{totalFocus === 0 ? ' — no sessions yet' : ''}).</li>
          <li>• Practical vs passive: {s.projects.length} projects vs {totalFocus} focus minutes — projects are the practical evidence; focus minutes alone do not raise skills.</li>
        </ul>
      </Card>
    </div>
  )
}
