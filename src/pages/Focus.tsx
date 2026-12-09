import { useEffect, useRef, useState } from 'react'
import { ALL_COURSES, courseById } from '../data/curriculum'
import { useStore } from '../lib/store'
import { focusScoreForDay, focusStreak, focusTotals } from '../lib/focus'
import { nextUnmasteredLesson } from '../lib/planner'
import { fmtMinutes, todayStr } from '../lib/utils'
import { Badge, Btn, Card, Crumb, EmptyState, Field, ProgressBar, SectionTitle, Stat, inputCls } from '../components/ui'

const PRESETS = [
  { label: 'Pomodoro 25/5', work: 25, breakMin: 5 },
  { label: 'Deep work 50/10', work: 50, breakMin: 10 },
  { label: 'Deep work 90/15', work: 90, breakMin: 15 },
]

const DISTRACTION_CHIPS = ['Phone', 'Social media', 'Noise', 'Hunger / thirst', 'Someone interrupted', 'Other']

type Phase = 'idle' | 'focus' | 'break' | 'done'

export default function FocusPage() {
  const s = useStore()
  const today = todayStr()

  const [preset, setPreset] = useState(0)
  const [useCustom, setUseCustom] = useState(false)
  const [customWork, setCustomWork] = useState(45)
  const [customBreak, setCustomBreak] = useState(10)

  const [phase, setPhase] = useState<Phase>('idle')
  const [running, setRunning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(PRESETS[0].work * 60)

  const [targetKind, setTargetKind] = useState<'lesson' | 'task'>('lesson')
  const [courseId, setCourseId] = useState('')
  const [lesson, setLesson] = useState('')
  const [taskId, setTaskId] = useState('')
  const [objective, setObjective] = useState('')
  const [note, setNote] = useState('')
  const [distractionInput, setDistractionInput] = useState('')
  const [distractions, setDistractions] = useState<string[]>([])

  // End-of-session report
  const [objectiveMet, setObjectiveMet] = useState<boolean | null>(null)
  const [reportNote, setReportNote] = useState('')
  const [lastReport, setLastReport] = useState<{ planned: number; actual: number; distractions: number; met: boolean | null } | null>(null)

  // Timestamp-based timer: immune to tab throttling. Paused time is never
  // counted — focused time only accrues while a focus stretch is running.
  const endAtRef = useRef(0)
  const remainingRef = useRef(PRESETS[0].work * 60 * 1000)
  const focusedAccumRef = useRef(0) // ms of focus from finished stretches
  const stretchStartRef = useRef(0)
  const startedAtRef = useRef<string | null>(null)
  const savedRef = useRef(false)

  const workMin = useCustom ? customWork : PRESETS[preset].work
  const breakMin = useCustom ? customBreak : PRESETS[preset].breakMin
  const phaseLenMs = phase === 'break' ? breakMin * 60_000 : workMin * 60_000

  const focusedMs = (): number => {
    let ms = focusedAccumRef.current
    if (running && phase === 'focus' && stretchStartRef.current) ms += Date.now() - stretchStartRef.current
    return ms
  }

  // Tick: derive the display from wall-clock time, not from counting ticks.
  useEffect(() => {
    if (!running) return
    const tick = () => {
      const left = Math.max(0, endAtRef.current - Date.now())
      setSecondsLeft(Math.ceil(left / 1000))
      if (left <= 0) {
        setRunning(false)
        if (phase === 'focus') {
          focusedAccumRef.current += Date.now() - stretchStartRef.current
          setPhase('done')
        } else {
          setPhase('idle')
          setSecondsLeft(workMin * 60)
        }
      }
    }
    tick()
    const t = setInterval(tick, 250)
    return () => clearInterval(t)
  }, [running, phase, workMin])

  const beginStretch = (lenMs: number) => {
    endAtRef.current = Date.now() + lenMs
    remainingRef.current = lenMs
    stretchStartRef.current = Date.now()
    setSecondsLeft(Math.ceil(lenMs / 1000))
    setRunning(true)
  }

  const startFocus = () => {
    if (phase === 'idle' || phase === 'done') {
      startedAtRef.current = new Date().toISOString()
      focusedAccumRef.current = 0
      savedRef.current = false
      setDistractions([])
      setObjectiveMet(null)
      setReportNote('')
      setLastReport(null)
      setPhase('focus')
      beginStretch(workMin * 60_000)
    }
  }

  const pause = () => {
    if (phase === 'focus') focusedAccumRef.current += Date.now() - stretchStartRef.current
    remainingRef.current = Math.max(0, endAtRef.current - Date.now())
    setRunning(false)
  }

  const resume = () => {
    stretchStartRef.current = Date.now()
    endAtRef.current = Date.now() + remainingRef.current
    setRunning(true)
  }

  const startBreak = () => {
    setPhase('break')
    beginStretch(breakMin * 60_000)
  }

  const saveSession = (actualMin: number, met: boolean | null, notes: string, dists: string[]) => {
    if (savedRef.current || actualMin < 1 || !startedAtRef.current) return
    savedRef.current = true
    s.addFocusSession({
      startedAt: startedAtRef.current,
      minutes: actualMin,
      courseId: courseId || undefined,
      taskId: targetKind === 'task' ? taskId || undefined : undefined,
      lesson: targetKind === 'lesson' ? lesson || undefined : undefined,
      objective: objective || undefined,
      notes: notes || undefined,
      distractions: dists,
      plannedMinutes: workMin,
      objectiveMet: met ?? undefined,
    })
  }

  const endSession = () => {
    // Freeze the timer first so the report phase stops accruing time.
    if (running && phase === 'focus') focusedAccumRef.current += Date.now() - stretchStartRef.current
    remainingRef.current = Math.max(0, endAtRef.current - Date.now())
    setRunning(false)
    setPhase('done')
  }

  const finishSession = () => {
    const actualMin = Math.round(focusedMs() / 60_000)
    saveSession(actualMin, objectiveMet, reportNote || note, distractions)
    setLastReport({ planned: workMin, actual: actualMin, distractions: distractions.length, met: objectiveMet })
    setPhase('idle')
    setRunning(false)
    setSecondsLeft(workMin * 60)
    setDistractions([])
    setObjectiveMet(null)
    setReportNote('')
  }

  const discardSession = () => {
    savedRef.current = true // do not auto-save on unmount either
    setPhase('idle')
    setRunning(false)
    setSecondsLeft(workMin * 60)
    setDistractions([])
  }

  // On unmount (leaving the page mid-session): save only if at least 1
  // minute of focused time accrued and the session was not already saved.
  const saveRef = useRef<() => void>(() => {})
  saveRef.current = () => {
    if (!startedAtRef.current || savedRef.current) return
    if (running && phase === 'focus') focusedAccumRef.current += Date.now() - stretchStartRef.current
    const actualMin = Math.round(focusedAccumRef.current / 60_000)
    saveSession(actualMin, objectiveMet, reportNote || note, distractions)
  }
  useEffect(() => () => { saveRef.current() }, [])

  const addDistraction = (label: string) => {
    const text = label.trim()
    if (!text) return
    const stamp = new Date().toTimeString().slice(0, 5)
    setDistractions((d) => [...d, `${stamp} — ${text}`])
    setDistractionInput('')
  }

  const selectedCourse = courseId ? courseById(courseId) : undefined
  const lessonOptions = lessonOptionsFor(selectedCourse?.topics ?? [], s.lessonProgress, courseId)
  const openTasks = s.tasks.filter((t) => t.status !== 'done' && t.status !== 'cancelled')

  const totals = focusTotals(s.focusSessions, today)
  const streak = focusStreak(s.focusSessions, today)
  const score = focusScoreForDay(s.focusSessions, today, s.settings.dailyTargetMinutes)
  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
  const ss = String(secondsLeft % 60).padStart(2, '0')
  const progressPct = phase === 'idle' ? 0 : 100 - (secondsLeft * 1000 / phaseLenMs) * 100
  const actualSoFar = Math.round(focusedMs() / 60_000)
  const focusLabel = targetKind === 'lesson'
    ? (lesson ? `${selectedCourse?.title ?? ''} — ${lesson}` : objective || 'No lesson picked')
    : (s.tasks.find((t) => t.id === taskId)?.title ?? objective ?? 'No task picked')

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Focus Room' }]} />
      <SectionTitle title="Focus Room" sub="Distraction-free timer. Paused time is never counted — only seconds while the timer runs. Leaving the page mid-session still saves it once 1 minute of focus has accrued." />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Today's focus score" value={`${score.score}/100`} sub={score.breakdown} />
        <Stat label="Focus streak" value={`${streak} day${streak === 1 ? '' : 's'}`} sub="consecutive days with a session" />
        <Stat label="Today" value={fmtMinutes(totals.todayMin)} sub={`target ${fmtMinutes(s.settings.dailyTargetMinutes)}`} />
        <Stat label="All time" value={fmtMinutes(totals.totalMin)} sub={`${totals.sessionCount} sessions · ${fmtMinutes(totals.weekMin)} this week`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="text-center">
          <div className="mb-2 flex flex-wrap justify-center gap-2">
            {PRESETS.map((p, i) => (
              <button
                key={p.label}
                disabled={phase !== 'idle'}
                onClick={() => { setPreset(i); setUseCustom(false); setSecondsLeft(p.work * 60) }}
                className={`rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50 ${!useCustom && preset === i ? 'bg-[var(--accent)] text-white' : ''}`}
              >{p.label}</button>
            ))}
            <button
              disabled={phase !== 'idle'}
              onClick={() => setUseCustom(true)}
              className={`rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50 ${useCustom ? 'bg-[var(--accent)] text-white' : ''}`}
            >Custom</button>
          </div>
          {useCustom ? (
            <div className="mx-auto mb-3 grid max-w-xs grid-cols-2 gap-2">
              <Field label="Focus minutes"><input type="number" min={1} max={240} className={inputCls} value={customWork} onChange={(e) => { setCustomWork(Number(e.target.value)); setSecondsLeft(Number(e.target.value) * 60) }} /></Field>
              <Field label="Break minutes"><input type="number" min={1} max={60} className={inputCls} value={customBreak} onChange={(e) => setCustomBreak(Number(e.target.value))} /></Field>
            </div>
          ) : null}

          <p className="text-6xl font-bold tabular-nums">{mm}:{ss}</p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {phase === 'idle' ? 'Ready' : phase === 'focus' ? `Focus · ${workMin} min` : phase === 'break' ? `Break · ${breakMin} min` : 'Session complete — write your report'}
            {phase === 'focus' || phase === 'done' ? ` · focused so far ${fmtMinutes(actualSoFar)}` : ''}
          </p>
          <div className="mx-auto mt-2 max-w-md"><ProgressBar value={Math.max(0, Math.min(100, progressPct))} /></div>
          {phase !== 'idle' && phase !== 'done' ? <p className="mt-2 text-sm">Focusing on: <strong>{focusLabel}</strong></p> : null}

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {phase === 'idle' ? <Btn onClick={startFocus}>Start focus</Btn> : null}
            {phase === 'focus' && running ? <Btn onClick={pause}>Pause</Btn> : null}
            {phase === 'focus' && !running ? <Btn onClick={resume}>Resume</Btn> : null}
            {phase === 'focus' ? <Btn variant="outline" onClick={endSession}>End session & report</Btn> : null}
            {phase === 'break' && running ? <Btn onClick={() => { remainingRef.current = Math.max(0, endAtRef.current - Date.now()); setRunning(false) }}>Pause break</Btn> : null}
            {phase === 'break' && !running ? <Btn onClick={resume}>Resume break</Btn> : null}
            {phase === 'break' ? <Btn variant="ghost" onClick={() => { setPhase('idle'); setRunning(false); setSecondsLeft(workMin * 60) }}>Skip break</Btn> : null}
            {phase === 'idle' && lastReport === null ? <Btn variant="outline" onClick={startBreak}>Take a break</Btn> : null}
          </div>

          {phase === 'done' ? (
            <div className="mx-auto mt-4 max-w-md rounded-lg border p-3 text-left">
              <SectionTitle title="Session report" sub={`Planned ${fmtMinutes(workMin)} · actually focused ${fmtMinutes(Math.round(focusedMs() / 60_000))} · ${distractions.length} distraction${distractions.length === 1 ? '' : 's'}`} />
              <Field label="Did you meet your objective?">
                <div className="flex gap-2">
                  <button onClick={() => setObjectiveMet(true)} className={`rounded-lg border px-3 py-1.5 text-sm ${objectiveMet === true ? 'bg-emerald-600 text-white' : ''}`}>Yes</button>
                  <button onClick={() => setObjectiveMet(false)} className={`rounded-lg border px-3 py-1.5 text-sm ${objectiveMet === false ? 'bg-red-600 text-white' : ''}`}>No</button>
                </div>
              </Field>
              <div className="mt-2"><Field label="Session notes"><textarea className={inputCls} rows={2} value={reportNote} onChange={(e) => setReportNote(e.target.value)} placeholder="What did you finish? What was hard? What is next?" /></Field></div>
              <div className="mt-3 flex gap-2">
                <Btn onClick={finishSession}>Save session</Btn>
                <Btn variant="ghost" onClick={discardSession}>Discard</Btn>
              </div>
              <p className="mt-2 text-xs text-[var(--muted)]">Sessions under 1 minute of focus are not saved.</p>
            </div>
          ) : null}

          {lastReport ? (
            <p className="mx-auto mt-3 max-w-md rounded-lg border bg-emerald-50 p-2.5 text-sm text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200">
              Saved: {fmtMinutes(lastReport.actual)} focused of {fmtMinutes(lastReport.planned)} planned · {lastReport.distractions} distraction{lastReport.distractions === 1 ? '' : 's'} · objective {lastReport.met === null ? 'not rated' : lastReport.met ? 'met ✓' : 'not met'}.
            </p>
          ) : null}

          {/* Focus target */}
          <div className="mx-auto mt-4 grid max-w-md gap-2 text-left">
            <Field label="Focus on">
              <div className="flex gap-2">
                <button onClick={() => setTargetKind('lesson')} className={`rounded-lg border px-3 py-1.5 text-sm ${targetKind === 'lesson' ? 'bg-[var(--accent)] text-white' : ''}`}>Course lesson</button>
                <button onClick={() => setTargetKind('task')} className={`rounded-lg border px-3 py-1.5 text-sm ${targetKind === 'task' ? 'bg-[var(--accent)] text-white' : ''}`}>Task</button>
              </div>
            </Field>
            {targetKind === 'lesson' ? (
              <>
                <Field label="Course"><select className={inputCls} value={courseId} onChange={(e) => { setCourseId(e.target.value); setLesson('') }}><option value="">— pick a course —</option>{ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}</select></Field>
                {selectedCourse ? (
                  <Field label="Lesson (next unmastered first)"><select className={inputCls} value={lesson} onChange={(e) => setLesson(e.target.value)}><option value="">— pick a lesson —</option>{lessonOptions.map((l) => <option key={l} value={l}>{l}</option>)}</select></Field>
                ) : null}
              </>
            ) : (
              <Field label="Task"><select className={inputCls} value={taskId} onChange={(e) => setTaskId(e.target.value)}><option value="">— pick a task —</option>{openTasks.map((t) => <option key={t.id} value={t.id}>{t.title}{t.dueDate ? ` (due ${t.dueDate})` : ''}</option>)}</select></Field>
            )}
            <Field label="Objective"><input className={inputCls} value={objective} onChange={(e) => setObjective(e.target.value)} placeholder="e.g. Finish Pandas groupby" /></Field>
            <Field label="Session notes"><textarea className={inputCls} rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Quick notes during the session…" /></Field>
          </div>

          {/* Distraction log */}
          <div className="mx-auto mt-3 max-w-md text-left">
            <p className="mb-1 text-xs font-medium text-[var(--muted)]">Distraction log — one tap while the timer runs</p>
            <div className="flex flex-wrap gap-1">
              {DISTRACTION_CHIPS.map((d) => (
                <button key={d} onClick={() => addDistraction(d)} className="rounded-full border px-2.5 py-1 text-xs hover:bg-[var(--surface-muted)]">+ {d}</button>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <input className={inputCls} value={distractionInput} onChange={(e) => setDistractionInput(e.target.value)} placeholder="Something else distracted you…" onKeyDown={(e) => { if (e.key === 'Enter') addDistraction(distractionInput) }} />
              <Btn variant="outline" onClick={() => addDistraction(distractionInput)}>Log</Btn>
            </div>
            {distractions.length > 0 ? (
              <ul className="mt-2 space-y-1 text-sm">
                {distractions.map((d, i) => (
                  <li key={i} className="flex items-center gap-2 rounded border px-2 py-1">
                    <span className="flex-1">{d}</span>
                    <button className="text-xs text-red-600 hover:underline" onClick={() => setDistractions((prev) => prev.filter((_, j) => j !== i))}>Remove</button>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>

        <div>
          <Card className="mb-4">
            <SectionTitle title="Today's focus score" sub="From real sessions only: actual vs daily target, minus 5 points per distraction (max −25)." />
            <div className="flex items-end gap-3">
              <p className="text-4xl font-bold">{score.score}<span className="text-lg text-[var(--muted)]">/100</span></p>
              <p className="pb-1 text-sm text-[var(--muted)]">{score.breakdown}</p>
            </div>
            <div className="mt-2"><ProgressBar value={score.score} /></div>
            <p className="mt-2 text-sm text-[var(--muted)]">{score.sessions} session{score.sessions === 1 ? '' : 's'} today · streak {streak} day{streak === 1 ? '' : 's'} · {fmtMinutes(totals.weekMin)} focused this week.</p>
          </Card>

          <Card>
            <SectionTitle title="Focus history" sub="Real sessions only — no invented hours." />
            {s.focusSessions.length === 0 ? (
              <EmptyState title="No focus sessions yet" body="Start the timer above. A session is saved once you have focused for at least 1 minute." />
            ) : (
              <ul className="space-y-2">
                {[...s.focusSessions].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 15).map((f) => {
                  const course = f.courseId ? courseById(f.courseId) : undefined
                  const label = f.lesson
                    ? `${course?.title ?? f.courseId} — ${f.lesson}`
                    : f.objective ?? (f.taskId ? s.tasks.find((t) => t.id === f.taskId)?.title ?? 'Task session' : 'Focus session')
                  return (
                    <li key={f.id} className="rounded-lg border p-2.5 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium">{label}</span>
                        <strong>{fmtMinutes(f.minutes)}</strong>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
                        <span>{f.startedAt.slice(0, 10)} {f.startedAt.slice(11, 16)}</span>
                        {f.plannedMinutes ? <span>· planned {fmtMinutes(f.plannedMinutes)}</span> : null}
                        {f.distractions?.length ? <span>· {f.distractions.length} distraction{f.distractions.length > 1 ? 's' : ''}</span> : null}
                        {f.objectiveMet !== undefined ? <Badge tone={f.objectiveMet ? 'green' : 'red'}>{f.objectiveMet ? 'Objective met' : 'Objective missed'}</Badge> : null}
                      </div>
                      {f.notes ? <p className="mt-1 text-xs">{f.notes}</p> : null}
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}

/** Lesson options for a course: next unmastered lesson first, then the rest. */
function lessonOptionsFor(topics: string[], lp: Record<string, import('../lib/types').LessonProgress>, courseId: string): string[] {
  if (!courseId) return []
  const next = nextUnmasteredLesson(lp, courseId)
  if (!next) return [...topics]
  return [next.lesson, ...topics.filter((t) => t !== next.lesson)]
}
