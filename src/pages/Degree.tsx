import { useMemo, useState } from 'react'
import { TRACKS, trackById } from '../data/curriculum'
import { useStore } from '../lib/store'
import { Badge, Btn, Card, Crumb, EmptyState, Field, ProgressBar, SectionTitle, inputCls } from '../components/ui'

export default function DegreePage() {
  const s = useStore()
  const [semester, setSemester] = useState(1)
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [credits, setCredits] = useState('')
  const [totalMarks, setTotalMarks] = useState('100')
  const [faculty, setFaculty] = useState('')
  const [mapped, setMapped] = useState('')
  const [asgTitle, setAsgTitle] = useState('')
  const [asgDue, setAsgDue] = useState('')
  const [asgSubject, setAsgSubject] = useState('')

  const subjects = s.subjects.filter((x) => x.semester === semester)
  const semesters = [1, 2, 3, 4, 5, 6, 7, 8]

  /** Credit-weighted average marks % for a subject list (unweighted when no credits recorded). */
  const weightedMarks = (list: typeof s.subjects): number | null => {
    const marked = list.filter((x) => x.marks !== undefined && x.totalMarks)
    if (!marked.length) return null
    const wSum = marked.reduce((n, x) => n + (x.credits ?? 1), 0)
    return Math.round(marked.reduce((n, x) => n + ((x.marks ?? 0) / (x.totalMarks ?? 100)) * 100 * (x.credits ?? 1), 0) / wSum)
  }
  const avgAttendance = (list: typeof s.subjects): number | null => {
    const att = list.filter((x) => x.attendancePct !== undefined)
    if (!att.length) return null
    return Math.round(att.reduce((n, x) => n + (x.attendancePct ?? 0), 0) / att.length)
  }

  const semMarks = weightedMarks(subjects)
  const semAtt = avgAttendance(subjects)
  const semCredits = subjects.reduce((n, x) => n + (x.credits ?? 0), 0)

  // Whole-degree overview, from real records only.
  const overview = useMemo(() => {
    const totalSubjects = s.subjects.length
    const totalCredits = s.subjects.reduce((n, x) => n + (x.credits ?? 0), 0)
    const mapped = s.subjects.filter((x) => x.mappedTrackId).length
    const overallMarks = weightedMarks(s.subjects)
    const overallAtt = avgAttendance(s.subjects)
    const perSem = semesters.map((n) => {
      const list = s.subjects.filter((x) => x.semester === n)
      return { sem: n, count: list.length, marks: weightedMarks(list), att: avgAttendance(list), credits: list.reduce((a, x) => a + (x.credits ?? 0), 0) }
    })
    return { totalSubjects, totalCredits, mapped, overallMarks, overallAtt, perSem }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.subjects])

  const upcoming = [...s.assignments]
    .filter((a) => a.status === 'pending')
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'My Degree' }]} />
      <SectionTitle title="My Degree — BSc CS (Data Science), Galgotias University" sub="University subjects are kept separate from professional courses, but mapped to Tracks A–I so nothing is learned twice." />
      <Card className="mb-4 border-blue-200 bg-blue-50/60 dark:bg-blue-950/30">
        <p className="text-sm"><strong>Important:</strong> the curriculum tracks are <strong>not</strong> your university syllabus. Galgotias subjects and DS Journey OS tracks are two different things — add your actual university subjects below and map each one to a track only where the content genuinely overlaps (e.g. a university Python subject maps to Track A). A subject with no overlap stays unmapped; that is fine, and the app never pretends a university subject equals a track.</p>
      </Card>

      {/* Degree overview */}
      <Card className="mb-4">
        <SectionTitle title="Degree overview" sub="Across all 8 semesters, from the subjects you have actually entered." />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div><p className="text-xs text-[var(--muted)]">Subjects entered</p><p className="text-2xl font-semibold">{overview.totalSubjects}</p></div>
          <div><p className="text-xs text-[var(--muted)]">Total credits</p><p className="text-2xl font-semibold">{overview.totalCredits || '—'}</p></div>
          <div><p className="text-xs text-[var(--muted)]">Overall marks (credit-weighted)</p><p className="text-2xl font-semibold">{overview.overallMarks === null ? '—' : `${overview.overallMarks}%`}</p></div>
          <div><p className="text-xs text-[var(--muted)]">Overall attendance</p><p className="text-2xl font-semibold">{overview.overallAtt === null ? '—' : `${overview.overallAtt}%`}</p></div>
          <div><p className="text-xs text-[var(--muted)]">Mapped to a track</p><p className="text-2xl font-semibold">{overview.mapped} / {overview.totalSubjects}</p></div>
        </div>
        <div className="mt-4 space-y-2">
          {overview.perSem.filter((p) => p.count > 0).map((p) => (
            <div key={p.sem} className="flex items-center gap-3 text-sm">
              <span className="w-20 shrink-0">Sem {p.sem}</span>
              <span className="w-24 shrink-0 text-xs text-[var(--muted)]">{p.count} subject(s){p.credits ? ` · ${p.credits} credits` : ''}</span>
              <div className="flex-1"><ProgressBar value={p.marks ?? 0} /></div>
              <span className="w-32 shrink-0 text-right text-xs text-[var(--muted)]">
                Marks {p.marks === null ? '—' : `${p.marks}%`} · Att {p.att === null ? '—' : `${p.att}%`}
              </span>
            </div>
          ))}
          {overview.totalSubjects === 0 ? <p className="text-sm text-[var(--muted)]">No subjects entered yet — add your Semester 1 subjects below to start the record.</p> : null}
        </div>
      </Card>

      <div className="mb-4 flex flex-wrap gap-2">
        {semesters.map((n) => (
          <button key={n} onClick={() => setSemester(n)} className={`rounded-lg border px-3 py-2 text-sm ${semester === n ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface)]'}`}>Semester {n}</button>
        ))}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-xs text-[var(--muted)]">Subjects (Sem {semester})</p><p className="text-2xl font-semibold">{subjects.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Credits (Sem {semester})</p><p className="text-2xl font-semibold">{semCredits || '—'}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Avg attendance</p><p className="text-2xl font-semibold">{semAtt === null ? '—' : `${semAtt}%`}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Avg marks (credit-weighted)</p><p className="text-2xl font-semibold">{semMarks === null ? '—' : `${semMarks}%`}</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <SectionTitle title={`Semester ${semester} subjects`} />
          {subjects.length === 0 ? <EmptyState title="No subjects yet" body="Add your actual Galgotias subjects for this semester. They are your source of truth — the tracks are the professional map." /> : (
            <ul className="space-y-3">
              {subjects.map((sub) => {
                const pct = sub.marks !== undefined && sub.totalMarks ? Math.round((sub.marks / sub.totalMarks) * 100) : null
                const track = sub.mappedTrackId ? trackById(sub.mappedTrackId) : undefined
                return (
                  <li key={sub.id} className="rounded-lg border p-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-medium">{sub.name} {sub.code ? <span className="text-xs text-[var(--muted)]">({sub.code})</span> : null}</p>
                        <p className="text-xs text-[var(--muted)]">{sub.faculty ? `Faculty: ${sub.faculty} · ` : ''}{sub.credits ? `${sub.credits} credits · ` : ''}{track ? `Mapped to Track ${track.id} — ${track.title}` : 'Not mapped to any track yet'}</p>
                      </div>
                      <button className="text-xs text-red-600 hover:underline" onClick={() => s.deleteSubject(sub.id)}>Delete</button>
                    </div>
                    {pct !== null ? (
                      <div className="mt-2">
                        <div className="flex justify-between text-xs"><span>Marks</span><span>{sub.marks}/{sub.totalMarks} ({pct}%)</span></div>
                        <ProgressBar value={pct} className="mt-1" />
                      </div>
                    ) : null}
                    {sub.attendancePct !== undefined ? (
                      <div className="mt-2">
                        <div className="flex justify-between text-xs"><span>Attendance</span><span>{sub.attendancePct}%{sub.attendancePct < 75 ? ' — below the usual 75% line' : ''}</span></div>
                        <ProgressBar value={sub.attendancePct} className="mt-1" />
                      </div>
                    ) : null}
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Field label="Marks (obtained)">
                        <input type="number" min={0} className={inputCls} value={sub.marks ?? ''} placeholder="e.g. 78" onChange={(e) => s.updateSubject(sub.id, { marks: e.target.value === '' ? undefined : Number(e.target.value), totalMarks: sub.totalMarks ?? 100 })} />
                      </Field>
                      <Field label="Total marks">
                        <input type="number" min={1} className={inputCls} value={sub.totalMarks ?? ''} placeholder="e.g. 100" onChange={(e) => s.updateSubject(sub.id, { totalMarks: e.target.value === '' ? undefined : Number(e.target.value) })} />
                      </Field>
                      <Field label="Credits">
                        <input type="number" min={0} className={inputCls} value={sub.credits ?? ''} placeholder="e.g. 4" onChange={(e) => s.updateSubject(sub.id, { credits: e.target.value === '' ? undefined : Number(e.target.value) })} />
                      </Field>
                      <Field label="Attendance %">
                        <input type="number" min={0} max={100} className={inputCls} value={sub.attendancePct ?? ''} placeholder="e.g. 85" onChange={(e) => s.updateSubject(sub.id, { attendancePct: e.target.value === '' ? undefined : Number(e.target.value) })} />
                      </Field>
                    </div>
                    <Field label="Map to curriculum track">
                      <select className={inputCls} value={sub.mappedTrackId ?? ''} onChange={(e) => s.updateSubject(sub.id, { mappedTrackId: e.target.value || undefined })}>
                        <option value="">— not mapped —</option>
                        {TRACKS.map((t) => <option key={t.id} value={t.id}>Track {t.id} — {t.title}</option>)}
                      </select>
                    </Field>
                    {sub.notes ? <p className="mt-1 text-xs text-[var(--muted)]">{sub.notes}</p> : null}
                  </li>
                )
              })}
            </ul>
          )}
          <div className="mt-4 space-y-2 border-t pt-4">
            <h4 className="font-medium">Add subject</h4>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Subject name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Programming in Python" /></Field>
              <Field label="Code"><input className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} placeholder="e.g. BCS-101" /></Field>
              <Field label="Credits"><input type="number" min={0} className={inputCls} value={credits} onChange={(e) => setCredits(e.target.value)} placeholder="e.g. 4" /></Field>
              <Field label="Total marks"><input type="number" min={1} className={inputCls} value={totalMarks} onChange={(e) => setTotalMarks(e.target.value)} placeholder="100" /></Field>
              <Field label="Faculty"><input className={inputCls} value={faculty} onChange={(e) => setFaculty(e.target.value)} placeholder="Teacher name" /></Field>
              <Field label="Map to track"><select className={inputCls} value={mapped} onChange={(e) => setMapped(e.target.value)}><option value="">— later —</option>{TRACKS.map((t) => <option key={t.id} value={t.id}>Track {t.id} — {t.title}</option>)}</select></Field>
            </div>
            <Btn onClick={() => { if (!name.trim()) return; s.addSubject({ semester, name: name.trim(), code: code.trim() || undefined, credits: credits === '' ? undefined : Number(credits), totalMarks: totalMarks === '' ? undefined : Number(totalMarks), faculty: faculty.trim() || undefined, mappedTrackId: mapped || undefined }); setName(''); setCode(''); setCredits(''); setTotalMarks('100'); setFaculty(''); setMapped('') }}>Add subject</Btn>
          </div>
        </Card>

        <Card>
          <SectionTitle title="Assignments & deadlines" sub="University assignments, internal assessments and exams." />
          {upcoming.length > 0 ? (
            <p className="mb-2 text-xs text-[var(--muted)]">Next pending deadline: <strong>{upcoming[0].title}</strong> — due {upcoming[0].dueDate}</p>
          ) : null}
          {s.assignments.length === 0 ? <EmptyState title="No assignments yet" body="Add assignment deadlines here — the Study Planner pulls them into your daily plan automatically." /> : (
            <ul className="space-y-2">
              {[...s.assignments].sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map((a) => {
                const subj = a.subjectId ? s.subjects.find((x) => x.id === a.subjectId) : undefined
                return (
                  <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                    <span>
                      <span className="font-medium">{a.title}</span>
                      <span className="block text-xs text-[var(--muted)]">Due {a.dueDate}{subj ? ` · ${subj.name}` : ''}{a.marks !== undefined ? ` · Marks ${a.marks}` : ''}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      <Badge tone={a.status === 'graded' ? 'green' : a.status === 'submitted' ? 'blue' : 'amber'}>{a.status}</Badge>
                      <select className="rounded border bg-[var(--surface)] px-1 py-1 text-xs" value={a.status} onChange={(e) => s.updateAssignment(a.id, { status: e.target.value as 'pending' | 'submitted' | 'graded' })}>
                        <option value="pending">Pending</option><option value="submitted">Submitted</option><option value="graded">Graded</option>
                      </select>
                      <button className="text-xs text-red-600 hover:underline" onClick={() => s.deleteAssignment(a.id)}>Delete</button>
                    </span>
                  </li>
                )
              })}
            </ul>
          )}
          <div className="mt-4 space-y-2 border-t pt-4">
            <h4 className="font-medium">Add assignment</h4>
            <Field label="Title"><input className={inputCls} value={asgTitle} onChange={(e) => setAsgTitle(e.target.value)} placeholder="e.g. DBMS lab file" /></Field>
            <div className="grid grid-cols-2 gap-2">
              <Field label="Due date"><input type="date" className={inputCls} value={asgDue} onChange={(e) => setAsgDue(e.target.value)} /></Field>
              <Field label="Subject"><select className={inputCls} value={asgSubject} onChange={(e) => setAsgSubject(e.target.value)}><option value="">—</option>{s.subjects.map((x) => <option key={x.id} value={x.id}>{x.name} (Sem {x.semester})</option>)}</select></Field>
            </div>
            <Btn onClick={() => { if (!asgTitle.trim() || !asgDue) return; s.addAssignment({ title: asgTitle.trim(), dueDate: asgDue, status: 'pending', subjectId: asgSubject || undefined }); setAsgTitle(''); setAsgDue('') }}>Add assignment</Btn>
          </div>
        </Card>
      </div>
    </div>
  )
}
