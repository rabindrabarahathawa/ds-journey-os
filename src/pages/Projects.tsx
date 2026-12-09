import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { CheckCircle2, ChevronDown, ExternalLink, FlaskConical, Play } from 'lucide-react'
import { PROJECT_TEMPLATES, courseById } from '../data/curriculum'
import { useStore } from '../lib/store'
import type { Project } from '../lib/types'
import { Badge, Btn, Card, Crumb, EmptyState, Field, ProgressBar, SectionTitle, inputCls } from '../components/ui'

/** Stage pipeline, in order — matches Project.status. */
const STAGES = ['idea', 'research', 'data', 'development', 'testing', 'deployment', 'documentation', 'completed'] as const
type Stage = (typeof STAGES)[number]

/** Quality checklist — the five checks every project must genuinely pass. */
const QUALITY = [
  'Problem stated',
  'Data sourced',
  'Code runs',
  'Results documented',
  'README written',
] as const

const STAGE_LABEL: Record<Stage, string> = {
  idea: 'Idea', research: 'Research', data: 'Data', development: 'Development',
  testing: 'Testing', deployment: 'Deployment', documentation: 'Documentation', completed: 'Completed',
}

interface Scorecard {
  briefPct: number
  checklistPct: number
  evidenceCount: number
  overall: number
}

function scorecard(p: Project): Scorecard {
  const briefFields = [p.problem, p.objectives, p.stack].filter((v) => v && v.trim().length > 0).length
  const briefPct = Math.round((briefFields / 3) * 100)
  const done = QUALITY.filter((q) => p.checklist[q]).length
  const checklistPct = Math.round((done / QUALITY.length) * 100)
  const evidenceCount = p.evidence?.length ?? 0
  const evidencePct = Math.min(100, (evidenceCount / 3) * 100)
  const overall = Math.round(briefPct * 0.4 + checklistPct * 0.4 + evidencePct * 0.2)
  return { briefPct, checklistPct, evidenceCount, overall }
}

export default function ProjectsPage() {
  const s = useStore()
  const [openId, setOpenId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('Data Analysis')
  const [problem, setProblem] = useState('')
  const [stack, setStack] = useState('')
  const [evText, setEvText] = useState<Record<string, string>>({})
  const [evUrl, setEvUrl] = useState<Record<string, string>>({})

  // Briefs are the curriculum's real suggested projects (PROJECT_TEMPLATES),
  // each linked to its real course. Starting one creates a real store project.
  const startedKeys = useMemo(
    () => new Set(s.projects.filter((p) => p.courseId).map((p) => `${p.courseId}|${p.name}`)),
    [s.projects],
  )

  const openProject = openId ? s.projects.find((p) => p.id === openId) : undefined

  function startBrief(t: (typeof PROJECT_TEMPLATES)[number]) {
    const course = courseById(t.courseId)
    s.addProject({
      name: t.name,
      courseId: t.courseId,
      category: course?.track === 'F' ? 'GenAI' : course?.track === 'D' || course?.track === 'E' ? 'Machine Learning' : 'Data Analysis',
      status: 'idea',
      problem: t.problem,
      objectives: course ? `Complete the ${course.title} course project: ${t.problem}` : t.problem,
      stack: t.stack,
      checklist: {},
      evidence: [],
    })
  }

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Project Lab' }]} />
      <SectionTitle
        title="Project Lab — in-app briefs, checklists, evidence"
        sub="Every brief below is a real suggested project from the curriculum. Start one and it becomes a real project in your store — work it through the stages, pass the quality checklist, and attach evidence. Evidence is text + link only, stored in-app; never claim an external certificate."
      />

      {/* ---- Briefs ---- */}
      <Card className="mb-4">
        <SectionTitle title="Project briefs — pick one and start" sub="Each brief names its course. Starting a brief creates the project; the brief stays available until you start it." />
        <div className="grid gap-2 md:grid-cols-2">
          {PROJECT_TEMPLATES.map((t) => {
            const course = courseById(t.courseId)
            const started = startedKeys.has(`${t.courseId}|${t.name}`)
            return (
              <div key={`${t.courseId}|${t.name}`} className="flex items-start justify-between gap-3 rounded-lg border p-3">
                <div className="min-w-0">
                  <p className="font-medium">{t.name}</p>
                  <p className="mt-0.5 text-sm text-[var(--muted)]">{t.problem}</p>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    {course ? <Link to={`/courses/${course.id}`} className="text-[var(--accent)] hover:underline">{course.id} · {course.title}</Link> : t.courseId}
                    {' · '}{t.stack}
                  </p>
                </div>
                {started ? (
                  <Badge tone="green">Started</Badge>
                ) : (
                  <Btn onClick={() => startBrief(t)} className="shrink-0"><Play size={14} /> Start brief</Btn>
                )}
              </div>
            )
          })}
        </div>
      </Card>

      {/* ---- Custom project ---- */}
      <Card className="mb-4">
        <SectionTitle title="Or start your own project" sub="Not from a brief — your own idea, same stages and checklists." />
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Project name"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nepal Earthquake Data Explorer" /></Field>
          <Field label="Category">
            <select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>
              {['Data Analysis', 'Machine Learning', 'Deep Learning', 'NLP', 'GenAI', 'Dashboard', 'Data Engineering', 'Research'].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Problem statement"><input className={inputCls} value={problem} onChange={(e) => setProblem(e.target.value)} placeholder="What problem does this solve?" /></Field>
          <Field label="Tech stack"><input className={inputCls} value={stack} onChange={(e) => setStack(e.target.value)} placeholder="e.g. Python, FastAPI, Docker" /></Field>
        </div>
        <div className="mt-3">
          <Btn onClick={() => { if (!name.trim()) return; s.addProject({ name: name.trim(), category, problem: problem.trim(), objectives: '', stack: stack.trim(), status: 'idea', checklist: {}, evidence: [] }); setName(''); setProblem(''); setStack('') }}>Create project</Btn>
        </div>
      </Card>

      {/* ---- Project list ---- */}
      {s.projects.length === 0 ? (
        <EmptyState title="No projects yet" body="Start a brief above or create your own project. Projects become evidence in the Skill Matrix and the portfolio." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {s.projects.map((p) => {
            const sc = scorecard(p)
            const stageIdx = STAGES.indexOf(p.status)
            const isOpen = openId === p.id
            return (
              <Card key={p.id} className="anim-fade-up hover-lift">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold">{p.name}</h3>
                    <p className="text-xs text-[var(--muted)]">
                      {p.category} · {p.stack || 'no stack listed'}
                      {p.courseId && courseById(p.courseId) ? <> · <Link to={`/courses/${p.courseId}`} className="text-[var(--accent)] hover:underline">{p.courseId}</Link></> : null}
                    </p>
                  </div>
                  <Badge tone={p.status === 'completed' ? 'green' : 'blue'}>{STAGE_LABEL[p.status]}</Badge>
                </div>
                {p.problem ? <p className="mt-2 text-sm text-[var(--muted)]">{p.problem}</p> : null}

                {/* Scorecard — computed from real records only. */}
                <div className="mt-3 rounded-lg bg-[var(--surface-muted)] p-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">Scorecard</span>
                    <span className="font-semibold">{sc.overall}% overall</span>
                  </div>
                  <div className="mt-2 space-y-1.5 text-xs text-[var(--muted)]">
                    <div className="flex items-center gap-2"><span className="w-32 shrink-0">Brief completeness</span><ProgressBar value={sc.briefPct} className="flex-1" /><span className="w-9 text-right">{sc.briefPct}%</span></div>
                    <div className="flex items-center gap-2"><span className="w-32 shrink-0">Quality checklist</span><ProgressBar value={sc.checklistPct} className="flex-1" /><span className="w-9 text-right">{sc.checklistPct}%</span></div>
                    <div className="flex items-center gap-2"><span className="w-32 shrink-0">Evidence entries</span><span className="font-medium text-[var(--text)]">{sc.evidenceCount}</span><span>(text + link, in-app)</span></div>
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--muted)]">Overall = 40% brief + 40% checklist + 20% evidence (3 entries = full). Computed from this project's own records.</p>
                </div>

                {/* Stage stepper */}
                <div className="mt-3 flex flex-wrap items-center gap-1" aria-label="Project stages">
                  {STAGES.map((st, i) => (
                    <button
                      key={st}
                      onClick={() => s.updateProject(p.id, { status: st })}
                      className={`rounded-full px-2 py-1 text-[11px] font-medium transition-colors ${i <= stageIdx ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-muted)] text-[var(--muted)] hover:bg-[var(--border)]'}`}
                      title={`Move to stage: ${STAGE_LABEL[st]}`}
                    >
                      {i + 1}. {STAGE_LABEL[st]}
                    </button>
                  ))}
                </div>

                <button
                  className="mt-3 flex w-full items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium hover:bg-[var(--surface-muted)]"
                  onClick={() => setOpenId(isOpen ? null : p.id)}
                  aria-expanded={isOpen}
                >
                  <span className="flex items-center gap-2"><FlaskConical size={15} className="text-[var(--accent)]" /> Project detail — checklist, evidence, links</span>
                  <ChevronDown size={15} className={`transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>

                {isOpen && openProject ? (
                  <div className="mt-3 space-y-4 border-t pt-3">
                    {/* Quality checklist */}
                    <div>
                      <p className="text-xs font-medium text-[var(--muted)]">Quality checklist — tick only what is genuinely done</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {QUALITY.map((q) => (
                          <label key={q} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs ${openProject.checklist[q] ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : ''}`}>
                            <input
                              type="checkbox"
                              checked={!!openProject.checklist[q]}
                              onChange={(e) => s.updateProject(openProject.id, { checklist: { ...openProject.checklist, [q]: e.target.checked } })}
                            />
                            {openProject.checklist[q] ? <CheckCircle2 size={13} className="text-[var(--accent)]" /> : null}
                            {q}
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Objectives + links */}
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="Objectives"><input className={inputCls} value={openProject.objectives} placeholder="What will this project achieve?" onChange={(e) => s.updateProject(openProject.id, { objectives: e.target.value })} /></Field>
                      <Field label="GitHub URL"><input className={inputCls} value={openProject.github ?? ''} placeholder="https://github.com/…" onChange={(e) => s.updateProject(openProject.id, { github: e.target.value })} /></Field>
                      <Field label="Live URL"><input className={inputCls} value={openProject.liveUrl ?? ''} placeholder="https://…" onChange={(e) => s.updateProject(openProject.id, { liveUrl: e.target.value })} /></Field>
                      <Field label="Final reflection"><input className={inputCls} value={openProject.reflection ?? ''} placeholder="What did you learn?" onChange={(e) => s.updateProject(openProject.id, { reflection: e.target.value })} /></Field>
                    </div>

                    {/* Evidence — in-app text + link entries, no file upload. */}
                    <div>
                      <p className="text-xs font-medium text-[var(--muted)]">Evidence ({(openProject.evidence ?? []).length}) — text note + optional link, stored in-app</p>
                      {(openProject.evidence ?? []).length === 0 ? (
                        <p className="mt-1 text-xs text-[var(--muted)]">No evidence yet. Add a note about what you built, tested or shipped — with a link to the code, notebook or live app.</p>
                      ) : (
                        <ul className="mt-2 space-y-1.5">
                          {(openProject.evidence ?? []).map((ev, i) => (
                            <li key={i} className="flex items-start justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs">
                              <span className="min-w-0">
                                <span className="block">{ev.text}</span>
                                {ev.url ? <a href={ev.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[var(--accent)] hover:underline"><ExternalLink size={12} /> {ev.url}</a> : null}
                              </span>
                              <button
                                className="shrink-0 text-red-600 hover:underline"
                                onClick={() => s.updateProject(openProject.id, { evidence: (openProject.evidence ?? []).filter((_, j) => j !== i) })}
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                        <input className={inputCls} placeholder="Evidence note — e.g. Model trained, RMSE 0.42 on test set" value={evText[openProject.id] ?? ''} onChange={(e) => setEvText((prev) => ({ ...prev, [openProject.id]: e.target.value }))} />
                        <input className={inputCls} placeholder="Link (optional) — e.g. https://github.com/…/blob/…/notebook.ipynb" value={evUrl[openProject.id] ?? ''} onChange={(e) => setEvUrl((prev) => ({ ...prev, [openProject.id]: e.target.value }))} />
                        <Btn onClick={() => {
                          const text = (evText[openProject.id] ?? '').trim()
                          if (!text) return
                          const url = (evUrl[openProject.id] ?? '').trim()
                          s.updateProject(openProject.id, { evidence: [...(openProject.evidence ?? []), { text, url: url || undefined }] })
                          setEvText((prev) => ({ ...prev, [openProject.id]: '' }))
                          setEvUrl((prev) => ({ ...prev, [openProject.id]: '' }))
                        }}>Add evidence</Btn>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {openProject.github ? <a href={openProject.github} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-[var(--accent)] hover:underline"><ExternalLink size={14} /> GitHub</a> : null}
                      {openProject.liveUrl ? <a href={openProject.liveUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-sm text-[var(--accent)] hover:underline"><ExternalLink size={14} /> Live</a> : null}
                      <button className="ml-auto text-xs text-red-600 hover:underline" onClick={() => { s.deleteProject(openProject.id); setOpenId(null) }}>Delete project</button>
                    </div>
                  </div>
                ) : null}
              </Card>
            )
          })}
        </div>
      )}
      <p className="mt-4 text-sm text-[var(--muted)]">Portfolio: completed projects with a live link and documentation appear in the Career Center portfolio section. <Link to="/career" className="text-[var(--accent)] hover:underline">Open Career Center →</Link></p>
    </div>
  )
}
