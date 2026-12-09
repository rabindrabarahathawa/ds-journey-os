import { useMemo, useState } from 'react'
import { useStore } from '../lib/store'
import { blockMinutes, buildRecommendations, generateDayPlan, toMin, weekSummary } from '../lib/planner'
import type { Recommendation } from '../lib/planner'
import { fmtMinutes, todayStr } from '../lib/utils'
import { Badge, Btn, Card, Crumb, EmptyState, Field, SectionTitle, Stat, inputCls } from '../components/ui'

const KIND_TONES: Record<string, 'blue' | 'green' | 'amber' | 'purple' | 'neutral'> = {
  study: 'blue', revision: 'purple', task: 'amber', university: 'green', coding: 'blue', project: 'neutral',
}

const WEEKDAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function PlannerPage() {
  const s = useStore()
  const today = todayStr()
  const [date, setDate] = useState(today)
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('06:00')
  const [end, setEnd] = useState('07:00')
  const [kind, setKind] = useState('study')
  const [taskTitle, setTaskTitle] = useState('')
  const [taskDue, setTaskDue] = useState(today)
  const [taskPriority, setTaskPriority] = useState<'low' | 'medium' | 'high' | 'urgent'>('medium')
  const [target, setTarget] = useState(s.settings.dailyTargetMinutes)
  const [genMsg, setGenMsg] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editStart, setEditStart] = useState('')
  const [editEnd, setEditEnd] = useState('')
  const [actualEdits, setActualEdits] = useState<Record<string, string>>({})

  const recInput = useMemo(() => ({
    lessonProgress: s.lessonProgress,
    flashcards: s.flashcards,
    tasks: s.tasks,
    assignments: s.assignments,
    exercises: s.exercises,
    quizAttempts: s.quizAttempts,
    today,
  }), [s.lessonProgress, s.flashcards, s.tasks, s.assignments, s.exercises, s.quizAttempts, today])

  const recommendations = useMemo(() => buildRecommendations(recInput), [recInput])
  const week = useMemo(() => weekSummary(s.planBlocks, recommendations, today), [s.planBlocks, recommendations, today])

  const blocks = useMemo(
    () => s.planBlocks.filter((b) => b.date === date).sort((a, b) => a.start.localeCompare(b.start)),
    [s.planBlocks, date],
  )
  const plannedMin = blocks.reduce((n, b) => n + blockMinutes(b), 0)
  const actualMin = blocks.reduce((n, b) => n + (b.actualMinutes ?? 0), 0)
  const doneBlocks = blocks.filter((b) => b.done).length
  const confirmedCount = blocks.filter((b) => b.confirmed).length

  const overdue = useMemo(
    () => s.tasks.filter((t) => t.dueDate && t.dueDate < today && t.status !== 'done' && t.status !== 'cancelled')
      .sort((a, b) => (a.dueDate ?? '').localeCompare(b.dueDate ?? '')),
    [s.tasks, today],
  )
  const dueToday = useMemo(
    () => s.tasks.filter((t) => t.dueDate === today && t.status !== 'done' && t.status !== 'cancelled'),
    [s.tasks, today],
  )

  const generatePlan = () => {
    // Regeneration replaces ONLY unconfirmed generated blocks for this date.
    // Confirmed blocks and manually added blocks are never touched.
    for (const b of blocks) {
      if (b.generated && !b.confirmed) s.deletePlanBlock(b.id)
    }
    const fresh = generateDayPlan({ ...recInput, date, targetMinutes: target, existingBlocks: s.planBlocks.filter((b) => b.date === date) })
    for (const b of fresh) s.addPlanBlock(b)
    const confirmedMin = blocks.filter((b) => b.confirmed).reduce((n, b) => n + blockMinutes(b), 0)
    setGenMsg(fresh.length === 0
      ? confirmedMin >= target
        ? `Confirmed blocks already cover the ${fmtMinutes(target)} target — nothing to generate.`
        : 'No free time left in the day (06:00–23:00) — nothing to generate.'
      : `Generated ${fresh.length} block${fresh.length > 1 ? 's' : ''} (${fmtMinutes(fresh.reduce((n, b) => n + (toMin(b.end) - toMin(b.start)), 0))} planned). Confirm the ones you will do — confirmed blocks are never overwritten.`)
  }

  const addRecommendation = (rec: Recommendation) => {
    // Place it in the first free 06:00–23:00 gap that fits, around real blocks.
    const busy = blocks
      .map((b) => ({ start: toMin(b.start), end: toMin(b.end) }))
      .sort((a, b) => a.start - b.start)
    const toStr = (n: number) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
    let cursor = 6 * 60
    let slot: { start: number; end: number } | null = null
    for (const iv of busy) {
      if (iv.start - cursor >= rec.minutes) { slot = { start: cursor, end: cursor + rec.minutes }; break }
      cursor = Math.max(cursor, iv.end)
    }
    if (!slot && 23 * 60 - cursor >= rec.minutes) slot = { start: cursor, end: cursor + rec.minutes }
    if (!slot) { setGenMsg('No free slot left today for that item.'); return }
    s.addPlanBlock({
      date, start: toStr(slot.start), end: toStr(slot.end), title: rec.title,
      kind: rec.kind === 'lesson' ? 'study' : rec.kind === 'assignment' ? 'university' : rec.kind === 'exercise' ? 'coding' : rec.kind === 'task' ? 'task' : 'revision',
      confirmed: false, done: false, generated: true,
    })
    setGenMsg(`Added “${rec.title}” to ${date} (${toStr(slot.start)}–${toStr(slot.end)}).`)
  }

  const markDone = (id: string, done: boolean, planned: number) => {
    const actualStr = actualEdits[id]
    const actual = actualStr !== undefined && actualStr !== '' ? Number(actualStr) : undefined
    s.updatePlanBlock(id, { done, actualMinutes: done ? (actual ?? planned) : undefined })
  }

  const saveEdit = (id: string) => {
    if (!editTitle.trim() || !editStart || !editEnd || editEnd <= editStart) return
    s.updatePlanBlock(id, { title: editTitle.trim(), start: editStart, end: editEnd })
    setEditingId(null)
  }

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Study Planner' }]} />
      <SectionTitle
        title="Study Planner"
        sub="A plan built from your real progress — priority engine P1 degree/CS → P6 research, due revisions, weak topics and pending tasks. A manually confirmed block is never overwritten."
        right={<Btn onClick={generatePlan}>Generate {date === today ? "today's" : 'this day’s'} plan</Btn>}
      />
      {genMsg ? <p className="mb-3 rounded-lg border bg-[var(--surface)] p-2.5 text-sm">{genMsg}</p> : null}

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Planned" value={fmtMinutes(plannedMin)} sub={`${blocks.length} blocks · ${confirmedCount} confirmed`} />
        <Stat label="Actual" value={fmtMinutes(actualMin)} sub={`${doneBlocks}/${blocks.length} blocks done`} />
        <Stat label="Daily target" value={fmtMinutes(target)} sub="from Settings — editable here" />
        <Stat label="Overdue tasks" value={String(overdue.length)} sub={dueToday.length ? `${dueToday.length} due today` : 'nothing due today'} />
      </div>

      {/* Week view */}
      <Card className="mb-4">
        <SectionTitle title="Next 7 days" sub="Tap a day to plan it. Planned / actual minutes come from real blocks; focus is the top recommendation for that day." />
        <div className="grid gap-2 sm:grid-cols-7">
          {week.map((d) => {
            const dt = new Date(`${d.date}T00:00:00`)
            const selected = d.date === date
            return (
              <button
                key={d.date}
                onClick={() => setDate(d.date)}
                className={`rounded-lg border p-2.5 text-left text-sm ${selected ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'hover:bg-[var(--surface-muted)]'}`}
              >
                <p className="font-semibold">{WEEKDAY[dt.getDay()]} {dt.getDate()}</p>
                <p className="text-xs text-[var(--muted)]">{d.date === today ? 'Today' : d.date}</p>
                <p className="mt-1 text-xs">{d.total ? `${fmtMinutes(d.planned)} planned · ${fmtMinutes(d.actual)} actual · ${d.done}/${d.total} done` : 'No blocks yet'}</p>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--muted)]">Focus: {d.focus}</p>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Overdue tasks */}
      {overdue.length > 0 ? (
        <Card className="mb-4">
          <SectionTitle title={`Overdue — ${overdue.length} task${overdue.length > 1 ? 's' : ''}`} sub="These are already in today's generated plan. Clear them first." />
          <ul className="space-y-2">
            {overdue.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-2.5 text-sm">
                <span className="font-medium">{t.title}</span>
                <Badge tone={t.priority === 'urgent' ? 'red' : 'amber'}>{t.priority}</Badge>
                <span className="text-xs text-[var(--muted)]">due {t.dueDate}</span>
                <span className="ml-auto flex gap-2">
                  <Btn variant="outline" onClick={() => s.updateTask(t.id, { status: 'done' })}>Mark done</Btn>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          {/* Schedule */}
          <Card className="mb-4">
            <SectionTitle title="Schedule" sub={date === today ? 'Today' : date} />
            <div className="mb-3 flex flex-wrap items-end gap-2">
              <Field label="Date"><input type="date" className={inputCls + ' w-auto'} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
              <Field label="Daily target (min)"><input type="number" min={30} step={15} className={inputCls + ' w-24'} value={target} onChange={(e) => { const v = Number(e.target.value); setTarget(v); if (v > 0) s.updateSettings({ dailyTargetMinutes: v }) }} /></Field>
              <span className="pb-2 text-sm text-[var(--muted)]">Planned {fmtMinutes(plannedMin)} · Actual {fmtMinutes(actualMin)} · {doneBlocks}/{blocks.length} done</span>
            </div>
            {blocks.length === 0 ? <EmptyState title="No blocks yet" body="Generate a plan above, or add a time block below." /> : (
              <ul className="space-y-2">
                {blocks.map((b) => {
                  const planned = blockMinutes(b)
                  const editing = editingId === b.id
                  return (
                    <li key={b.id} className="rounded-lg border p-3 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="checkbox" checked={b.done} onChange={(e) => markDone(b.id, e.target.checked, planned)} title="Mark done" />
                        {editing ? (
                          <>
                            <input type="time" className={inputCls + ' w-auto'} value={editStart} onChange={(e) => setEditStart(e.target.value)} />
                            <input type="time" className={inputCls + ' w-auto'} value={editEnd} onChange={(e) => setEditEnd(e.target.value)} />
                            <input className={inputCls + ' min-w-40 flex-1'} value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                            <Btn onClick={() => saveEdit(b.id)}>Save</Btn>
                            <Btn variant="ghost" onClick={() => setEditingId(null)}>Cancel</Btn>
                          </>
                        ) : (
                          <>
                            <span className="font-medium">{b.start}–{b.end}</span>
                            <span className={b.done ? 'line-through text-[var(--muted)]' : ''}>{b.title}</span>
                            <Badge tone={KIND_TONES[b.kind] ?? 'neutral'}>{b.kind}</Badge>
                            {b.generated ? <Badge tone="neutral">auto</Badge> : null}
                            <Badge tone={b.confirmed ? 'green' : 'neutral'}>{b.confirmed ? 'Confirmed' : 'Draft'}</Badge>
                            <span className="ml-auto flex items-center gap-2">
                              {!b.confirmed ? <button className="text-xs text-[var(--accent)] hover:underline" onClick={() => s.updatePlanBlock(b.id, { confirmed: true })}>Confirm</button> : null}
                              {!b.confirmed ? <button className="text-xs text-[var(--accent)] hover:underline" onClick={() => { setEditingId(b.id); setEditTitle(b.title); setEditStart(b.start); setEditEnd(b.end) }}>Edit</button> : null}
                              <button className="text-xs text-red-600 hover:underline" onClick={() => s.deletePlanBlock(b.id)}>Delete</button>
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2 pl-6 text-xs text-[var(--muted)]">
                        <span>Planned {fmtMinutes(planned)}</span>
                        <label className="flex items-center gap-1">
                          Actual (min)
                          <input
                            type="number" min={0} className={inputCls + ' w-20 py-1'}
                            value={actualEdits[b.id] ?? (b.actualMinutes !== undefined ? String(b.actualMinutes) : '')}
                            placeholder={String(planned)}
                            onChange={(e) => setActualEdits((p) => ({ ...p, [b.id]: e.target.value }))}
                            onBlur={() => { const v = actualEdits[b.id]; if (v !== undefined && v !== '') s.updatePlanBlock(b.id, { actualMinutes: Number(v) }) }}
                          />
                        </label>
                        {b.actualMinutes !== undefined ? <span>· recorded {fmtMinutes(b.actualMinutes)}</span> : null}
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2 border-t pt-4 sm:grid-cols-4">
              <Field label="Start"><input type="time" className={inputCls} value={start} onChange={(e) => setStart(e.target.value)} /></Field>
              <Field label="End"><input type="time" className={inputCls} value={end} onChange={(e) => setEnd(e.target.value)} /></Field>
              <Field label="Kind">
                <select className={inputCls} value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="study">Study</option><option value="university">University</option><option value="coding">Coding</option><option value="project">Project</option><option value="revision">Revision</option><option value="task">Task</option>
                </select>
              </Field>
              <Field label="Title"><input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Python" /></Field>
            </div>
            <div className="mt-3"><Btn onClick={() => { if (!title.trim() || end <= start) return; s.addPlanBlock({ date, start, end, title: title.trim(), kind, confirmed: false, done: false }); setTitle('') }}>Add block</Btn></div>
          </Card>

          {/* Tasks */}
          <Card>
            <SectionTitle title="Tasks" sub="Quick-add, priorities, due dates. Overdue is detected automatically." />
            <div className="mb-3 flex flex-wrap gap-2">
              <input className={inputCls + ' flex-1 min-w-40'} placeholder="New task…" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && taskTitle.trim()) { s.addTask({ title: taskTitle.trim(), status: 'todo', priority: taskPriority, dueDate: taskDue }); setTaskTitle('') } }} />
              <input type="date" className={inputCls + ' w-auto'} value={taskDue} onChange={(e) => setTaskDue(e.target.value)} />
              <select className={inputCls + ' w-auto'} value={taskPriority} onChange={(e) => setTaskPriority(e.target.value as typeof taskPriority)}>
                <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="urgent">Urgent</option>
              </select>
              <Btn onClick={() => { if (!taskTitle.trim()) return; s.addTask({ title: taskTitle.trim(), status: 'todo', priority: taskPriority, dueDate: taskDue }); setTaskTitle('') }}>Add</Btn>
            </div>
            {s.tasks.length === 0 ? <EmptyState title="No tasks yet" body="Add your first task above. Tasks due today and overdue tasks appear on the Dashboard." /> : (
              <ul className="space-y-2">
                {[...s.tasks].sort((a, b) => (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')).map((t) => {
                  const isOverdue = t.dueDate && t.dueDate < today && t.status !== 'done'
                  return (
                    <li key={t.id} className="flex flex-wrap items-center gap-2 rounded-lg border p-3 text-sm">
                      <input type="checkbox" checked={t.status === 'done'} onChange={(e) => s.updateTask(t.id, { status: e.target.checked ? 'done' : 'todo' })} />
                      <span className={t.status === 'done' ? 'line-through text-[var(--muted)]' : ''}>{t.title}</span>
                      <Badge tone={t.priority === 'urgent' ? 'red' : t.priority === 'high' ? 'amber' : 'neutral'}>{t.priority}</Badge>
                      {t.dueDate ? <span className="text-xs text-[var(--muted)]">due {t.dueDate}</span> : null}
                      {isOverdue ? <Badge tone="red">Overdue</Badge> : null}
                      <button className="ml-auto text-xs text-red-600 hover:underline" onClick={() => s.deleteTask(t.id)}>Delete</button>
                    </li>
                  )
                })}
              </ul>
            )}
          </Card>
        </div>

        {/* What to study next */}
        <div>
          <Card>
            <SectionTitle title="What to study next" sub="Priority engine: P1 degree/CS, P2 Python/maths/stats/SQL/DS, P3 ML/DL, P4 AI Eng/GenAI, P5 Cloud/DE/MLOps, P6 research — weak topics and overdue work first within each level." />
            {recommendations.length === 0 ? (
              <EmptyState title="Everything is done" body="All 816 lessons are complete or mastered, no revisions due, no open tasks. Add a task or start a course to get recommendations." />
            ) : (
              <ul className="space-y-2">
                {recommendations.slice(0, 15).map((rec) => (
                  <li key={rec.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={rec.priority === 1 ? 'red' : rec.priority === 2 ? 'amber' : rec.priority <= 4 ? 'blue' : 'purple'}>P{rec.priority}</Badge>
                      <span className="font-medium">{rec.title}</span>
                      <span className="ml-auto text-xs text-[var(--muted)]">{fmtMinutes(rec.minutes)}</span>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted)]">{rec.detail}</p>
                    <p className="mt-0.5 text-xs">Why: {rec.reason}</p>
                    <div className="mt-2"><Btn variant="outline" onClick={() => addRecommendation(rec)}>Add to plan</Btn></div>
                  </li>
                ))}
              </ul>
            )}
            {recommendations.length > 15 ? <p className="mt-3 text-xs text-[var(--muted)]">Showing 15 of {recommendations.length} recommendations — the plan generator uses the full ordered list.</p> : null}
            <p className="mt-3 text-xs text-[var(--muted)]">
              Priority levels: {['P1 BSc + CS fundamentals', 'P2 Python, maths, stats, SQL, DS', 'P3 ML + DL', 'P4 AI Eng, GenAI, LLM, RAG, agents', 'P5 Cloud, DE, MLOps', 'P6 Advanced research'].map((p) => p).join(' · ')}
            </p>
          </Card>
        </div>
      </div>
    </div>
  )
}
