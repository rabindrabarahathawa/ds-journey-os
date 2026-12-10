import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ALL_COURSES, TRACKS, courseById } from '../data/curriculum'
import { useStore } from '../lib/store'
import { Badge, Btn, Card, Crumb, EmptyState, Field, SectionTitle, inputCls } from '../components/ui'

function kindToRoute(kind: 'lesson-quiz' | 'course-exam' | 'track-mock'): 'lesson' | 'course' | 'track' {
  return kind === 'lesson-quiz' ? 'lesson' : kind === 'course-exam' ? 'course' : 'track'
}

export default function AssessmentsPage() {
  const s = useStore()

  // Lesson quiz picker
  const [quizCourseId, setQuizCourseId] = useState('')
  const [quizLesson, setQuizLesson] = useState('')
  const quizCourse = quizCourseId ? courseById(quizCourseId) : undefined

  // Course exam browser
  const [examTrack, setExamTrack] = useState('all')
  const [examQuery, setExamQuery] = useState('')
  const examList = useMemo(() => ALL_COURSES.filter((c) =>
    (examTrack === 'all' || c.track === examTrack) &&
    (examQuery === '' || c.title.toLowerCase().includes(examQuery.toLowerCase()))), [examTrack, examQuery])

  // Manual record (external / offline attempts) — kept from the old page so
  // attempts taken outside the in-app engine can still be recorded honestly.
  const [showManual, setShowManual] = useState(false)
  const [title, setTitle] = useState('')
  const [courseId, setCourseId] = useState('')
  const [score, setScore] = useState('')
  const [total, setTotal] = useState('10')
  const [weak, setWeak] = useState('')

  const attempts = s.quizAttempts
  const avg = attempts.length ? Math.round(attempts.reduce((n, a) => n + (a.score / a.total) * 100, 0) / attempts.length) : 0
  const weakTopics = [...new Set(attempts.flatMap((a) => a.weakTopics))]

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Assessments' }]} />
      <SectionTitle title="Assessments & Practice" sub="Strict timed in-app exams from the real question bank — 4 questions per lesson, 3,896 in total. Nothing leaves the app; grading is instant." />
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Card><p className="text-xs text-[var(--muted)]">Attempts</p><p className="text-2xl font-semibold">{attempts.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Average accuracy</p><p className="text-2xl font-semibold">{attempts.length ? `${avg}%` : '—'}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Weak topics found</p><p className="text-2xl font-semibold">{weakTopics.length}</p></Card>
      </div>

      {/* 1 — Lesson quizzes */}
      <Card className="mb-4">
        <SectionTitle title="Lesson quizzes" sub="4 questions per lesson (2 MCQ + 1 short + 1 long/practical) · 15 minutes · no negative marking." />
        <div className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
          <Field label="Course">
            <select className={inputCls} value={quizCourseId} onChange={(e) => { setQuizCourseId(e.target.value); setQuizLesson('') }}>
              <option value="">Pick a course…</option>
              {ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
          <Field label="Lesson">
            <select className={inputCls} value={quizLesson} onChange={(e) => setQuizLesson(e.target.value)} disabled={!quizCourse}>
              <option value="">{quizCourse ? 'Pick a lesson…' : 'Pick a course first'}</option>
              {quizCourse?.topics.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <div className="flex items-end">
            {quizCourse && quizLesson ? (
              <Link to={`/exam/lesson/${encodeURIComponent(`${quizCourse.id}|${quizLesson}`)}`}><Btn>Start quiz</Btn></Link>
            ) : (
              <Btn className="opacity-40">Start quiz</Btn>
            )}
          </div>
        </div>
      </Card>

      {/* 2 — Course exams */}
      <Card className="mb-4">
        <SectionTitle title="Course exams" sub={`${ALL_COURSES.length} courses · 10 MCQ + 5 short + 2 long/practical · 60 minutes · negative marking −0.25 per wrong MCQ.`} />
        <div className="mb-3 flex flex-wrap gap-2">
          <input className={inputCls + ' max-w-xs'} placeholder="Search courses…" value={examQuery} onChange={(e) => setExamQuery(e.target.value)} />
          <select className={inputCls + ' w-auto'} value={examTrack} onChange={(e) => setExamTrack(e.target.value)}>
            <option value="all">All tracks</option>
            {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.label} — {t.title}</option>)}
          </select>
          <span className="self-center text-sm text-[var(--muted)]">{examList.length} courses</span>
        </div>
        <ul className="max-h-96 divide-y overflow-y-auto">
          {examList.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>
                <span className="text-sm font-medium">{c.title}</span>
                <span className="block text-xs text-[var(--muted)]">Track {c.track} · {c.topics.length} lessons · {c.difficulty}</span>
              </span>
              <Link to={`/exam/course/${encodeURIComponent(c.id)}`}><Btn variant="outline" className="px-2.5 py-1.5 text-xs">Start exam</Btn></Link>
            </li>
          ))}
        </ul>
        {examList.length === 0 ? <EmptyState title="No courses match" body="Try a different search or track filter." /> : null}
      </Card>

      {/* 3 — Track mocks */}
      <Card className="mb-4">
        <SectionTitle title="Track mock exams — IIT/NIT pattern" sub="20 MCQ + 8 short + 4 long/practical · 120 minutes · negative marking −0.25 per wrong MCQ." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {TRACKS.map((t) => {
            const courseCount = t.courses.length
            const lessonCount = t.courses.reduce((n, c) => n + c.topics.length, 0)
            return (
              <div key={t.id} className="rounded-lg border p-3">
                <p className="font-medium">Track {t.label} — {t.title}</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">{courseCount} courses · {lessonCount} lessons</p>
                <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{t.description}</p>
                <Link to={`/exam/track/${encodeURIComponent(t.id)}`} className="mt-2 inline-block"><Btn variant="outline" className="px-2.5 py-1.5 text-xs">Start mock exam</Btn></Link>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Past attempts */}
      <Card className="mb-4">
        <SectionTitle title="Attempt history" sub="Every in-app exam attempt, with its review. Weak topics feed the Revision Center and the AI Assistant." />
        {attempts.length === 0 ? <EmptyState title="No attempts yet" body="Take a lesson quiz, course exam or track mock above. Accuracy and weak-topic lists appear here once you have real data." /> : (
          <ul className="space-y-2">
            {attempts.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                <span>
                  <span className="font-medium">{a.quizTitle}</span>
                  <span className="block text-xs text-[var(--muted)]">
                    {a.date}
                    {a.autoSubmitted ? ' · auto-submitted' : ''}
                    {a.tabSwitches ? ` · ${a.tabSwitches} tab switch${a.tabSwitches > 1 ? 'es' : ''}` : ''}
                    {a.weakTopics.length ? ` · weak: ${a.weakTopics.join(', ')}` : ''}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <Badge tone={a.score / a.total >= 0.8 ? 'green' : a.score / a.total >= 0.5 ? 'blue' : 'red'}>{a.score}/{a.total} · {Math.round((a.score / a.total) * 100)}%</Badge>
                  {a.kind && a.examId && a.answers ? (
                    <Link to={`/exam/${kindToRoute(a.kind)}/${encodeURIComponent(a.examId)}?review=${a.id}`} className="text-sm font-medium text-[var(--accent)] hover:underline">Review</Link>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {/* Manual record, preserved for external/offline attempts */}
      <Card>
        <button className="text-sm font-medium text-[var(--accent)] hover:underline" onClick={() => setShowManual((v) => !v)}>
          {showManual ? 'Hide manual attempt form' : 'Record an attempt taken outside the app (e.g. an offline test)'}
        </button>
        {showManual ? (
          <div className="mt-3 space-y-2">
            <Field label="Quiz / assessment title"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. SQL window functions quiz" /></Field>
            <Field label="Course"><select className={inputCls} value={courseId} onChange={(e) => setCourseId(e.target.value)}><option value="">—</option>{ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Score (correct)"><input type="number" className={inputCls} value={score} onChange={(e) => setScore(e.target.value)} /></Field>
              <Field label="Total questions"><input type="number" className={inputCls} value={total} onChange={(e) => setTotal(e.target.value)} /></Field>
            </div>
            <Field label="Weak topics (comma separated)"><input className={inputCls} value={weak} onChange={(e) => setWeak(e.target.value)} placeholder="e.g. RANK vs DENSE_RANK" /></Field>
            <Btn onClick={() => {
              const sc = Number(score), tot = Number(total)
              if (!title.trim() || !tot || sc < 0 || sc > tot) return
              s.addQuizAttempt({ quizTitle: title.trim(), courseId: courseId || undefined, score: sc, total: tot, date: new Date().toISOString().slice(0, 10), weakTopics: weak.split(',').map((t) => t.trim()).filter(Boolean) })
              setTitle(''); setScore(''); setWeak('')
            }}>Record attempt</Btn>
          </div>
        ) : null}
      </Card>
    </div>
  )
}
