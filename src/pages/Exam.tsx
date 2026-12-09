import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Bookmark, CheckCircle2, Clock, Eye, Flag, XCircle } from 'lucide-react'
import { buildCourseExam, buildLessonQuiz, buildTrackMock, gradeExam, gradeShort } from '../lib/exam'
import type { BankQuestion, ExamSpec } from '../lib/exam'
import { courseById, trackById } from '../data/curriculum'
import { useStore } from '../lib/store'
import { Badge, Btn, Card, Crumb, EmptyState, SectionTitle } from '../components/ui'

type Phase = 'start' | 'running' | 'review'
type SubmitReason = 'manual' | 'time' | 'tabs'

type Answers = Record<string, { selected?: number | null; text?: string }>

const MAX_TAB_SWITCHES = 3

function resolveSpec(kind: string | undefined, id: string | undefined): ExamSpec | null {
  if (!kind || !id) return null
  if (kind === 'lesson') {
    const sep = id.indexOf('|')
    if (sep < 0) return null
    const courseId = id.slice(0, sep)
    const lesson = id.slice(sep + 1)
    if (!courseById(courseId)) return null
    return buildLessonQuiz(courseId, lesson)
  }
  if (kind === 'course') {
    if (!courseById(id)) return null
    return buildCourseExam(id)
  }
  if (kind === 'track') {
    if (!trackById(id)) return null
    return buildTrackMock(id)
  }
  return null
}

function fmtTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60)
  const s = totalSeconds % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}

function isAnswered(q: BankQuestion, a: Answers[string] | undefined): boolean {
  if (!a) return false
  if (q.type === 'mcq') return a.selected !== null && a.selected !== undefined
  return (a.text ?? '').trim().length > 0
}

export default function ExamPage() {
  const { kind, id } = useParams()
  const [searchParams] = useSearchParams()
  const s = useStore()

  const spec = useMemo(() => resolveSpec(kind, id), [kind, id])
  const reviewAttemptId = searchParams.get('review')
  const reviewAttempt = useMemo(
    () => (reviewAttemptId ? s.quizAttempts.find((a) => a.id === reviewAttemptId) : undefined),
    [reviewAttemptId, s.quizAttempts],
  )

  const [phase, setPhase] = useState<Phase>(reviewAttempt?.answers ? 'review' : 'start')
  const [answers, setAnswers] = useState<Answers>(reviewAttempt?.answers ?? {})
  const [current, setCurrent] = useState(0)
  const [marked, setMarked] = useState<Set<string>>(new Set())
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [tabSwitches, setTabSwitches] = useState(0)
  const [showTabWarning, setShowTabWarning] = useState(false)
  const [submitReason, setSubmitReason] = useState<SubmitReason>('manual')
  const [result, setResult] = useState<ReturnType<typeof gradeExam> | null>(null)
  const [weakTopics, setWeakTopics] = useState<string[]>([])

  const answersRef = useRef(answers)
  answersRef.current = answers
  const submittedRef = useRef(false)
  const savedRef = useRef(false)
  const tabSwitchesRef = useRef(0)

  // If the review link points at an attempt whose spec no longer resolves, fall back to start.
  useEffect(() => {
    if (reviewAttemptId && reviewAttempt && !reviewAttempt.answers) setPhase('start')
  }, [reviewAttemptId, reviewAttempt])

  const doSubmit = useCallback((reason: SubmitReason) => {
    if (!spec || submittedRef.current) return
    submittedRef.current = true
    const r = gradeExam(spec, answersRef.current)
    const finalScore = Math.max(0, r.scored - r.negative)
    const weak = [...new Set(spec.questions.filter((_q, i) => {
      const pq = r.perQuestion[i]
      return pq.correct === false
    }).map((q) => q.lessonId.split('|')[1]))]
    setResult(r)
    setWeakTopics(weak)
    setSubmitReason(reason)
    setPhase('review')
    if (!savedRef.current) {
      savedRef.current = true
      s.addQuizAttempt({
        quizTitle: spec.title,
        courseId: spec.courseId,
        score: Math.round(finalScore * 100) / 100,
        total: r.total,
        date: new Date().toISOString().slice(0, 10),
        weakTopics: weak,
        kind: spec.kind,
        examId: spec.lessonId ?? spec.courseId ?? spec.trackId,
        tabSwitches: tabSwitchesRef.current,
        autoSubmitted: reason !== 'manual',
        negative: r.negative,
        answers: answersRef.current,
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spec])

  // Countdown timer
  useEffect(() => {
    if (phase !== 'running') return
    if (secondsLeft <= 0) { doSubmit('time'); return }
    const t = setInterval(() => setSecondsLeft((v) => v - 1), 1000)
    return () => clearInterval(t)
  }, [phase, secondsLeft, doSubmit])

  // Tab-switch / window-blur detection. A tab switch fires visibilitychange;
  // losing focus to another app fires blur while the page stays visible.
  // Either counts once per event; 3 switches auto-submits the exam.
  useEffect(() => {
    if (phase !== 'running') return
    const onSwitch = () => {
      tabSwitchesRef.current += 1
      const n = tabSwitchesRef.current
      setTabSwitches(n)
      setShowTabWarning(true)
      if (n >= MAX_TAB_SWITCHES) doSubmit('tabs')
    }
    const onVisibility = () => { if (document.hidden) onSwitch() }
    const onBlur = () => { if (!document.hidden) onSwitch() }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('blur', onBlur)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('blur', onBlur)
    }
  }, [phase, doSubmit])

  if (!spec) {
    return (
      <EmptyState
        title="Exam not found"
        body="The exam link is invalid — the course, lesson or track in the URL does not exist."
        action={<Link to="/assessments"><Btn>Back to Assessments</Btn></Link>}
      />
    )
  }

  const totalMarks = spec.questions.reduce((n, q) => n + q.marks, 0)
  const mcqCount = spec.questions.filter((q) => q.type === 'mcq').length
  const answeredCount = spec.questions.filter((q) => isAnswered(q, answers[q.id])).length

  // ----- Review of a past attempt (opened from Assessments) -----
  if (phase === 'review' && reviewAttempt?.answers) {
    const r = gradeExam(spec, reviewAttempt.answers)
    const finalScore = Math.max(0, r.scored - r.negative)
    return (
      <div>
        <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Assessments', to: '/assessments' }, { label: 'Review' }]} />
        <ReviewScreen
          spec={spec}
          result={r}
          finalScore={finalScore}
          answers={reviewAttempt.answers}
          tabSwitches={reviewAttempt.tabSwitches ?? 0}
          autoSubmitted={reviewAttempt.autoSubmitted ?? false}
          submittedDate={reviewAttempt.date}
          isPastReview
        />
      </div>
    )
  }

  // ----- Start screen -----
  if (phase === 'start') {
    return (
      <div>
        <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Assessments', to: '/assessments' }, { label: spec.title }]} />
        <SectionTitle title={spec.title} sub="Strict timed exam — in-app only. No answer ever leaves this device." />
        <Card className="max-w-2xl">
          <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><dt className="text-xs text-[var(--muted)]">Questions</dt><dd className="text-xl font-semibold">{spec.questions.length}</dd></div>
            <div><dt className="text-xs text-[var(--muted)]">Total marks</dt><dd className="text-xl font-semibold">{totalMarks}</dd></div>
            <div><dt className="text-xs text-[var(--muted)]">Duration</dt><dd className="text-xl font-semibold">{spec.durationMinutes} min</dd></div>
            <div><dt className="text-xs text-[var(--muted)]">MCQs</dt><dd className="text-xl font-semibold">{mcqCount}</dd></div>
          </dl>
          <div className="mt-4 space-y-1.5 text-sm">
            <p className="font-medium">Rules — read before you start:</p>
            <ul className="list-disc space-y-1 pl-5 text-[var(--muted)]">
              <li>The timer starts when you press Start and cannot be paused. At 0:00 the exam auto-submits.</li>
              {spec.negativeMarking
                ? <li>Negative marking is ON: −0.25 marks for every wrong MCQ answer. Unanswered MCQs score 0.</li>
                : <li>No negative marking in this quiz — a wrong MCQ scores 0, an unanswered one scores 0.</li>}
              <li>Switching tabs or moving focus away from this window shows a warning and is logged on your attempt. {MAX_TAB_SWITCHES} switches auto-submit the exam.</li>
              <li>Short answers are auto-checked against keywords; long / practical answers are rubric self-checks — mark yourself honestly against the rubric in the review.</li>
              <li>Your answers are graded instantly in this app and saved as an attempt. Nothing is uploaded to any exam site.</li>
            </ul>
          </div>
          <div className="mt-5 flex gap-2">
            <Btn onClick={() => {
              submittedRef.current = false
              savedRef.current = false
              tabSwitchesRef.current = 0
              setTabSwitches(0)
              setSecondsLeft(spec.durationMinutes * 60)
              setPhase('running')
            }}>Start exam</Btn>
            <Link to="/assessments"><Btn variant="ghost">Back to Assessments</Btn></Link>
          </div>
        </Card>
      </div>
    )
  }

  // ----- Review screen (just submitted) -----
  if (phase === 'review' && result) {
    const finalScore = Math.max(0, result.scored - result.negative)
    return (
      <div>
        <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Assessments', to: '/assessments' }, { label: 'Result' }]} />
        {submitReason !== 'manual' ? (
          <Card className="mb-4 border-amber-300 bg-amber-50 dark:bg-amber-950/40">
            <p className="flex items-start gap-2 text-sm font-medium text-amber-800 dark:text-amber-200">
              <AlertTriangle size={17} className="mt-0.5 shrink-0" />
              {submitReason === 'time'
                ? 'Time ran out — the exam was auto-submitted.'
                : `Auto-submitted after ${MAX_TAB_SWITCHES} tab/focus switches.`}
              {' '}This is recorded on your attempt.
            </p>
          </Card>
        ) : null}
        <ReviewScreen
          spec={spec}
          result={result}
          finalScore={finalScore}
          answers={answers}
          tabSwitches={tabSwitches}
          autoSubmitted={submitReason !== 'manual'}
          weakTopics={weakTopics}
        />
      </div>
    )
  }

  // ----- Running exam -----
  const q = spec.questions[current]
  const a = answers[q.id]
  const lowTime = secondsLeft <= 5 * 60
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold leading-snug">{spec.title}</h1>
        <span className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-lg font-semibold ${lowTime ? 'border-red-300 bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300' : 'bg-[var(--surface)]'}`}>
          <Clock size={17} /> {fmtTime(Math.max(0, secondsLeft))}
        </span>
      </div>
      {showTabWarning ? (
        <Card className="mb-3 border-amber-300 bg-amber-50 dark:bg-amber-950/40">
          <p className="flex flex-wrap items-start gap-2 text-sm font-medium text-amber-800 dark:text-amber-200">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            <span>Tab / focus switch detected — {tabSwitches} of {MAX_TAB_SWITCHES}. At {MAX_TAB_SWITCHES} the exam auto-submits and the switches are logged on your attempt.</span>
            <button className="underline" onClick={() => setShowTabWarning(false)}>Dismiss</button>
          </p>
        </Card>
      ) : null}
      <p className="mb-3 text-sm text-[var(--muted)]">Answered {answeredCount}/{spec.questions.length} · Marked for review {marked.size} · {spec.negativeMarking ? 'Negative marking −0.25 per wrong MCQ' : 'No negative marking'}</p>

      <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
        <Card>
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm font-medium">Question {current + 1} of {spec.questions.length}</p>
            <span className="flex gap-1.5">
              <Badge tone={q.type === 'mcq' ? 'blue' : q.type === 'short' ? 'green' : 'purple'}>{q.type === 'mcq' ? 'MCQ' : q.type === 'short' ? 'Short answer' : q.type === 'practical' ? 'Practical' : 'Long answer'}</Badge>
              <Badge>{q.marks} mark{q.marks > 1 ? 's' : ''}</Badge>
            </span>
          </div>
          <p className="mt-3 font-medium leading-relaxed">{q.question}</p>

          {q.type === 'mcq' && q.options ? (
            <div className="mt-4 space-y-2">
              {q.options.map((opt, i) => (
                <label key={i} className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 text-sm ${a?.selected === i ? 'border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]' : ''}`}>
                  <input
                    type="radio"
                    name={q.id}
                    checked={a?.selected === i}
                    onChange={() => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], selected: i } }))}
                    className="mt-0.5"
                  />
                  <span>{opt}</span>
                </label>
              ))}
            </div>
          ) : (
            <textarea
              className="mt-4 min-h-32 w-full rounded-lg border bg-[var(--surface)] p-3 text-sm"
              placeholder={q.type === 'short' ? 'Write 2–3 sentences in your own words…' : 'Write your answer here. For practical questions, describe what you built, the output, what failed and what you fixed.'}
              value={a?.text ?? ''}
              onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: { ...p[q.id], text: e.target.value } }))}
            />
          )}
          {(a?.text ?? '').trim().length > 0 && q.type !== 'mcq' ? (
            <p className="mt-1 text-xs text-[var(--muted)]">{(a?.text ?? '').trim().split(/\s+/).length} words</p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Btn variant="outline" onClick={() => setCurrent((c) => Math.max(0, c - 1))} className={current === 0 ? 'opacity-40' : ''}>← Previous</Btn>
            <Btn variant="outline" onClick={() => setCurrent((c) => Math.min(spec.questions.length - 1, c + 1))} className={current === spec.questions.length - 1 ? 'opacity-40' : ''}>Next →</Btn>
            <Btn
              variant={marked.has(q.id) ? 'primary' : 'ghost'}
              onClick={() => setMarked((prev) => {
                const next = new Set(prev)
                if (next.has(q.id)) next.delete(q.id); else next.add(q.id)
                return next
              })}
            >
              <Bookmark size={15} /> {marked.has(q.id) ? 'Marked for review' : 'Mark for review'}
            </Btn>
            <span className="flex-1" />
            <Btn onClick={() => {
              const unanswered = spec.questions.length - answeredCount
              if (unanswered > 0 && !window.confirm(`${unanswered} question${unanswered > 1 ? 's are' : ' is'} still unanswered. Submit anyway?`)) return
              doSubmit('manual')
            }}>Submit exam</Btn>
          </div>
        </Card>

        <Card>
          <p className="mb-2 text-sm font-medium">Question palette</p>
          <div className="grid grid-cols-5 gap-1.5 lg:grid-cols-4">
            {spec.questions.map((qq, i) => {
              const answered = isAnswered(qq, answers[qq.id])
              const isMarked = marked.has(qq.id)
              return (
                <button
                  key={qq.id}
                  onClick={() => setCurrent(i)}
                  className={`flex h-9 items-center justify-center rounded-lg border text-sm font-medium ${
                    i === current ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
                    : isMarked ? 'border-amber-400 bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200'
                    : answered ? 'border-emerald-400 bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                    : 'bg-[var(--surface)] text-[var(--muted)]'
                  }`}
                  title={`${qq.type} · ${answered ? 'answered' : 'unanswered'}${isMarked ? ' · marked for review' : ''}`}
                >
                  {i + 1}
                </button>
              )
            })}
          </div>
          <ul className="mt-3 space-y-1 text-xs text-[var(--muted)]">
            <li><span className="mr-1.5 inline-block h-3 w-3 rounded bg-emerald-200 align-middle dark:bg-emerald-900" /> Answered ({answeredCount})</li>
            <li><span className="mr-1.5 inline-block h-3 w-3 rounded bg-amber-200 align-middle dark:bg-amber-900" /> Marked for review ({marked.size})</li>
            <li><span className="mr-1.5 inline-block h-3 w-3 rounded border bg-[var(--surface)] align-middle" /> Unanswered ({spec.questions.length - answeredCount})</li>
          </ul>
          <p className="mt-3 text-xs text-[var(--muted)]">Click a number to jump to that question. Your answers are saved only when you submit.</p>
        </Card>
      </div>
    </div>
  )
}

function ReviewScreen({ spec, result, finalScore, answers, tabSwitches, autoSubmitted, weakTopics, submittedDate, isPastReview }: {
  spec: ExamSpec
  result: ReturnType<typeof gradeExam>
  finalScore: number
  answers: Answers
  tabSwitches: number
  autoSubmitted: boolean
  weakTopics?: string[]
  submittedDate?: string
  isPastReview?: boolean
}) {
  const pct = result.total ? Math.round((finalScore / result.total) * 100) : 0
  return (
    <div>
      <SectionTitle
        title={isPastReview ? `Review: ${spec.title}` : 'Result'}
        sub={isPastReview ? `Attempt from ${submittedDate ?? ''} — answers and grading as recorded.` : 'Graded instantly in-app. Check every question below against the correct answer.'}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card><p className="text-xs text-[var(--muted)]">Score</p><p className="text-2xl font-semibold">{finalScore} / {result.total}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Percentage</p><p className="text-2xl font-semibold">{pct}%</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Negative marks</p><p className="text-2xl font-semibold">{result.negative ? `−${result.negative}` : '0'}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Tab switches</p><p className="text-2xl font-semibold">{tabSwitches}{autoSubmitted ? ' · auto-submitted' : ''}</p></Card>
      </div>
      {weakTopics && weakTopics.length > 0 ? (
        <Card className="mb-4">
          <p className="text-sm font-medium">Weak topics to revise</p>
          <p className="mt-1 flex flex-wrap gap-1.5">{weakTopics.map((t) => <Badge key={t} tone="amber">{t}</Badge>)}</p>
          <Link to="/revision" className="mt-2 inline-block text-sm text-[var(--accent)] hover:underline">Open Revision Center →</Link>
        </Card>
      ) : null}

      <div className="space-y-3">
        {spec.questions.map((q, i) => {
          const pq = result.perQuestion[i]
          const a = answers[q.id]
          const status = pq.correct === true
            ? { icon: <CheckCircle2 size={16} className="text-emerald-600" />, label: 'Correct', tone: 'green' as const }
            : pq.correct === false
              ? { icon: <XCircle size={16} className="text-red-600" />, label: 'Wrong / no marks', tone: 'red' as const }
              : { icon: <Eye size={16} className="text-amber-600" />, label: 'Self-check against rubric', tone: 'amber' as const }
          const shortGrade = q.type === 'short' ? gradeShort(q, a?.text ?? '') : null
          return (
            <Card key={q.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-medium leading-relaxed">Q{i + 1}. {q.question}</p>
                <span className="flex shrink-0 items-center gap-1.5 text-sm">{status.icon}<Badge tone={status.tone}>{status.label} · {pq.scored}/{pq.max}</Badge></span>
              </div>
              {q.type === 'mcq' && q.options ? (
                <div className="mt-3 space-y-1.5 text-sm">
                  <p><span className="text-[var(--muted)]">Your answer: </span>{a?.selected !== null && a?.selected !== undefined ? q.options[a.selected] : <em>Not answered</em>}</p>
                  <p><span className="text-[var(--muted)]">Correct answer: </span><span className="font-medium text-emerald-700 dark:text-emerald-300">{q.answer}</span></p>
                  <p className="text-[var(--muted)]">{q.explanation}</p>
                  {spec.negativeMarking && pq.correct === false && a?.selected !== null && a?.selected !== undefined ? (
                    <p className="text-red-600 dark:text-red-300">−0.25 negative marking applied for this wrong MCQ.</p>
                  ) : null}
                </div>
              ) : q.type === 'short' ? (
                <div className="mt-3 space-y-1.5 text-sm">
                  <p><span className="text-[var(--muted)]">Your answer: </span>{(a?.text ?? '').trim() ? a?.text : <em>Not answered</em>}</p>
                  <p><span className="text-[var(--muted)]">Keyword check: </span>
                    {shortGrade ? `${shortGrade.matched.length}/${shortGrade.total} keywords matched${shortGrade.matched.length ? ` (${shortGrade.matched.join(', ')})` : ''}` : '—'}
                  </p>
                  <p><span className="text-[var(--muted)]">Model answer: </span>{q.answer}</p>
                  <p className="text-[var(--muted)]">{q.explanation}</p>
                </div>
              ) : (
                <div className="mt-3 space-y-1.5 text-sm">
                  <p><span className="text-[var(--muted)]">Your answer: </span>{(a?.text ?? '').trim() ? a?.text : <em>Not answered</em>}</p>
                  <p><span className="text-[var(--muted)]">Rubric: </span>{q.rubric ?? q.explanation}</p>
                  <p className="text-[var(--muted)]">Self-graded: full marks were recorded only if your answer was substantive (over 40 characters). Re-read it against the rubric and be honest — if it does not meet the rubric, treat this question as not yet mastered and revise the topic.</p>
                </div>
              )}
              <p className="mt-2 text-xs text-[var(--muted)]">Lesson: {q.lessonId.split('|')[1]} · {q.type === 'mcq' ? 'MCQ' : q.type}</p>
            </Card>
          )
        })}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Link to="/assessments"><Btn>Back to Assessments</Btn></Link>
        <Link to="/revision"><Btn variant="outline"><Flag size={15} /> Revise weak topics</Btn></Link>
      </div>
    </div>
  )
}
