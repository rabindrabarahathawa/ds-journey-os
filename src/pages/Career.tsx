import { useMemo, useState } from 'react'
import { ALL_COURSES, CAREER_ROLES, CAREER_TIMELINE, TRACKS, trackById } from '../data/curriculum'
import { useStore } from '../lib/store'
import type { LessonProgress } from '../lib/types'
import { courseProgress } from '../lib/utils'
import { Badge, Btn, Card, Crumb, Field, ProgressBar, SectionTitle, inputCls } from '../components/ui'

const STATUSES = ['interested', 'applied', 'assessment', 'interview', 'rejected', 'offer', 'accepted'] as const

/**
 * Role -> curriculum tracks. This is a judgement call about what each job
 * actually needs, kept separate from the curriculum itself: the tracks are
 * the professional map, the roles are what employers hire for.
 */
const ROLE_TRACKS: Record<string, string[]> = {
  'Data Analyst': ['A', 'B', 'C'],
  'Data Scientist': ['B', 'C', 'D'],
  'Machine Learning Engineer': ['A', 'D', 'E', 'H'],
  'AI Engineer': ['A', 'D', 'E', 'F', 'H'],
  'Senior AI Engineer': ['D', 'E', 'F', 'G', 'H', 'I'],
}

/** Evidence-weighted score for one lesson: mastered = 1, completed = 0.8,
 *  in-progress lessons earn only for the evidence checks actually done. */
function lessonScore(lp: Record<string, LessonProgress>, courseId: string, lesson: string): number {
  const p = lp[`${courseId}::${lesson}`]
  if (!p) return 0
  if (p.status === 'mastered') return 1
  if (p.status === 'completed') return 0.8
  const done = Object.values(p.evidence).filter(Boolean).length
  return (done / 5) * 0.5
}

interface RoleReadiness {
  role: string
  note: string
  trackIds: string[]
  lessonsPct: number
  lessonsDone: number
  lessonsTotal: number
  skillsPct: number
  skillsMatched: number
  skillsTotal: number
  examsPct: number | null
  examsCount: number
  readiness: number
  capped: boolean
  nextSteps: string[]
}

function computeReadiness(s: ReturnType<typeof useStore>): RoleReadiness[] {
  return CAREER_ROLES.map((r) => {
    const trackIds = ROLE_TRACKS[r.role] ?? []
    const courses = ALL_COURSES.filter((c) => trackIds.includes(c.track))
    let scoreSum = 0
    let total = 0
    let done = 0
    for (const c of courses) {
      for (const lesson of c.topics) {
        total++
        const sc = lessonScore(s.lessonProgress, c.id, lesson)
        scoreSum += sc
        const p = s.lessonProgress[`${c.id}::${lesson}`]
        if (p && (p.status === 'completed' || p.status === 'mastered')) done++
      }
    }
    const lessonsPct = total ? Math.round((scoreSum / total) * 100) : 0
    const skillLevels = r.requiredSkills.map((req) => s.skills.find((sk) => sk.name === req)?.level ?? 1)
    const skillsPct = Math.round((skillLevels.reduce((a, b) => a + b, 0) / (r.requiredSkills.length * 5)) * 100)
    const skillsMatched = skillLevels.filter((l) => l >= 3).length
    const courseIds = new Set(courses.map((c) => c.id))
    const attempts = s.quizAttempts.filter((a) => a.courseId && courseIds.has(a.courseId) && a.total > 0)
    const examsPct = attempts.length
      ? Math.round((attempts.reduce((a, x) => a + x.score / x.total, 0) / attempts.length) * 100)
      : null
    // Blend: 50% lesson evidence + 30% skill levels + 20% exam scores.
    // With no exams recorded the exam weight is dropped, not faked as 0.
    const denom = examsPct === null ? 80 : 100
    const raw = Math.round((lessonsPct * 50 + skillsPct * 30 + (examsPct ?? 0) * 20) / denom)
    // Senior AI Engineer: no amount of coursework claims seniority.
    const capped = r.role === 'Senior AI Engineer' && raw > 49
    const readiness = capped ? 49 : raw

    const nextSteps: string[] = []
    const weakestTrack = trackIds
      .map((tid) => ({ tid, pct: trackPct(s.lessonProgress, tid) }))
      .sort((a, b) => a.pct - b.pct)[0]
    if (weakestTrack && weakestTrack.pct < 100) {
      const t = trackById(weakestTrack.tid)
      nextSteps.push(`Weakest required track: ${t?.title ?? weakestTrack.tid} (${weakestTrack.pct}%) — work its next lesson.`)
    }
    const weakestSkill = r.requiredSkills
      .map((req) => ({ req, level: s.skills.find((sk) => sk.name === req)?.level ?? 1 }))
      .sort((a, b) => a.level - b.level)[0]
    if (weakestSkill && weakestSkill.level < 3) nextSteps.push(`Raise ${weakestSkill.req} to level 3 (now ${weakestSkill.level}) — evidence-gated in the Skill Matrix.`)
    if (examsPct === null) nextSteps.push('No exam attempts on these tracks yet — take a course exam in Assessments to prove the score.')
    else if (examsPct < 70) nextSteps.push(`Exam average on these tracks is ${examsPct}% — review weak topics in Revision before the next exam.`)
    const completedProjects = s.projects.filter((p) => p.status === 'completed' && p.courseId && courseIds.has(p.courseId)).length
    if (completedProjects === 0) nextSteps.push('No completed project on these tracks yet — employers hire on shipped work, not lessons.')
    return {
      role: r.role, note: r.readinessNote, trackIds,
      lessonsPct, lessonsDone: done, lessonsTotal: total,
      skillsPct, skillsMatched, skillsTotal: r.requiredSkills.length,
      examsPct, examsCount: attempts.length,
      readiness, capped, nextSteps,
    }
  })
}

function trackPct(lp: Record<string, LessonProgress>, trackId: string): number {
  const track = trackById(trackId)
  if (!track) return 0
  let done = 0
  let total = 0
  for (const c of track.courses) {
    const cp = courseProgress(lp, c.id)
    done += cp.done
    total += cp.total
  }
  return total ? Math.round((done / total) * 100) : 0
}

export default function CareerPage() {
  const s = useStore()
  const [company, setCompany] = useState('')
  const [role, setRole] = useState('Data Analyst')
  const [status, setStatus] = useState<(typeof STATUSES)[number]>('interested')
  const [notes, setNotes] = useState('')
  const [expanded, setExpanded] = useState<string | null>(null)

  const readiness = useMemo(() => computeReadiness(s), [s])
  const best = [...readiness].sort((a, b) => b.readiness - a.readiness)[0]

  const now = new Date()
  const jobDate = new Date(s.settings.targetJobYear, 0, 1)
  const seniorDate = new Date(s.settings.targetSeniorYear, 0, 1)
  const daysToJob = Math.max(0, Math.ceil((jobDate.getTime() - now.getTime()) / 86400000))
  const daysToSenior = Math.max(0, Math.ceil((seniorDate.getTime() - now.getTime()) / 86400000))
  const portfolio = s.projects.filter((p) => p.status === 'completed')

  // Milestones — every one is computed from real records, nothing is assumed.
  const lessonsDone = Object.values(s.lessonProgress).filter((p) => p.status === 'completed' || p.status === 'mastered').length
  const lessonsMastered = Object.values(s.lessonProgress).filter((p) => p.status === 'mastered').length
  const examAvg = s.quizAttempts.length
    ? Math.round((s.quizAttempts.reduce((a, x) => a + (x.total > 0 ? x.score / x.total : 0), 0) / s.quizAttempts.length) * 100)
    : null
  const skillsL3 = s.skills.filter((sk) => sk.level >= 3).length
  const milestones: { label: string; done: boolean; detail: string }[] = [
    { label: 'First lesson completed', done: lessonsDone >= 1, detail: `${lessonsDone} lesson(s) completed so far` },
    { label: '25 lessons completed', done: lessonsDone >= 25, detail: `${lessonsDone} / 25` },
    { label: '100 lessons completed', done: lessonsDone >= 100, detail: `${lessonsDone} / 100` },
    { label: 'First lesson mastered (all 5 evidence checks)', done: lessonsMastered >= 1, detail: `${lessonsMastered} mastered` },
    { label: 'First quiz / exam attempt', done: s.quizAttempts.length >= 1, detail: `${s.quizAttempts.length} attempt(s)` },
    { label: 'Exam average ≥ 70%', done: examAvg !== null && examAvg >= 70, detail: examAvg === null ? 'No attempts yet' : `Average ${examAvg}%` },
    { label: 'A skill at level 3 (Intermediate) or higher', done: skillsL3 >= 1, detail: `${skillsL3} skill(s) at level 3+` },
    { label: 'Track A halfway (50% of lessons)', done: trackPct(s.lessonProgress, 'A') >= 50, detail: `Track A at ${trackPct(s.lessonProgress, 'A')}%` },
    { label: 'First project completed', done: portfolio.length >= 1, detail: `${portfolio.length} completed` },
    { label: '3 projects completed', done: portfolio.length >= 3, detail: `${portfolio.length} / 3` },
    { label: 'First job / internship application sent', done: s.applications.length >= 1, detail: `${s.applications.length} application(s)` },
    { label: 'Reached an interview stage', done: s.applications.some((a) => ['interview', 'offer', 'accepted'].includes(a.status)), detail: s.applications.some((a) => ['interview', 'offer', 'accepted'].includes(a.status)) ? 'Interview stage reached' : 'Not yet' },
  ]
  const milestonesDone = milestones.filter((m) => m.done).length

  const funnel = STATUSES.map((st) => ({ status: st, count: s.applications.filter((a) => a.status === st).length }))

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Career Center' }]} />
      <SectionTitle title="Career Center" sub="Job-ready by 2030. Senior AI Engineer by 2035. These are goals — readiness is measured by evidence (lessons + skills + exam scores), never by course completion alone." />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card><p className="text-xs text-[var(--muted)]">Days to {s.settings.targetJobYear} target (1 Jan {s.settings.targetJobYear})</p><p className="text-2xl font-semibold">{daysToJob}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Days to {s.settings.targetSeniorYear} target (1 Jan {s.settings.targetSeniorYear})</p><p className="text-2xl font-semibold">{daysToSenior}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Applications</p><p className="text-2xl font-semibold">{s.applications.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Completed portfolio projects</p><p className="text-2xl font-semibold">{portfolio.length}</p></Card>
      </div>
      {best ? (
        <Card className="mb-4">
          <p className="text-sm">Closest role right now: <strong>{best.role} — {best.readiness}% ready</strong>. {best.capped ? 'Senior readiness is capped at 49%: seniority needs real professional experience, which no coursework can claim.' : 'Readiness blends lesson evidence (50%), skill levels (30%) and exam scores (20%).'}</p>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <Card className="mb-4">
            <SectionTitle title="Readiness by role" sub="50% lesson evidence · 30% skill levels · 20% exam scores. A role with no exam attempts yet is scored on lessons + skills only — the exam weight is dropped, never faked as zero." />
            <ul className="space-y-2">
              {readiness.map((r) => (
                <li key={r.role} className="rounded-lg border p-3 text-sm">
                  <button className="flex w-full items-center justify-between text-left" onClick={() => setExpanded(expanded === r.role ? null : r.role)}>
                    <strong>{r.role}</strong>
                    <span className="flex items-center gap-2">
                      <Badge tone={r.readiness >= 80 ? 'green' : r.readiness >= 50 ? 'blue' : 'neutral'}>{r.readiness}%</Badge>
                      <span className="text-xs text-[var(--muted)]">{expanded === r.role ? '▲' : '▼'}</span>
                    </span>
                  </button>
                  <p className="mt-1 text-[var(--muted)]">{r.note}</p>
                  <div className="mt-2"><ProgressBar value={r.readiness} /></div>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Lessons {r.lessonsPct}% ({r.lessonsDone}/{r.lessonsTotal} completed) · Skills {r.skillsPct}% ({r.skillsMatched}/{r.skillsTotal} at level 3+) · Exams {r.examsPct === null ? 'no attempts yet' : `${r.examsPct}% over ${r.examsCount} attempt(s)`}
                    {r.capped ? ' · Capped at 49% — seniority requires real work experience.' : ''}
                  </p>
                  {expanded === r.role ? (
                    <div className="mt-3 border-t pt-3">
                      <p className="mb-2 text-xs font-medium">Required tracks</p>
                      <ul className="space-y-2">
                        {r.trackIds.map((tid) => {
                          const t = trackById(tid)
                          const pct = trackPct(s.lessonProgress, tid)
                          return (
                            <li key={tid}>
                              <div className="flex justify-between text-xs"><span>Track {tid} — {t?.title ?? tid}</span><span>{pct}%</span></div>
                              <ProgressBar value={pct} className="mt-1" />
                            </li>
                          )
                        })}
                      </ul>
                      <p className="mb-1 mt-3 text-xs font-medium">What would move this role forward</p>
                      <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--muted)]">
                        {r.nextSteps.map((n) => <li key={n}>{n}</li>)}
                      </ul>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </Card>

          <Card className="mb-4">
            <SectionTitle title="Milestones" sub={`${milestonesDone} of ${milestones.length} reached — each one is checked against your real records.`} />
            <ul className="space-y-2 text-sm">
              {milestones.map((m) => (
                <li key={m.label} className="flex items-start gap-2">
                  <span className={m.done ? 'text-green-600' : 'text-[var(--muted)]'}>{m.done ? '✓' : '○'}</span>
                  <span className={m.done ? '' : 'text-[var(--muted)]'}><strong>{m.label}</strong> <span className="text-xs">— {m.detail}</span></span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <SectionTitle title="Career timeline" />
            <ol className="space-y-3">
              {CAREER_TIMELINE.map((t) => (
                <li key={t.period} className="flex gap-3 text-sm">
                  <Badge tone="blue">{t.period}</Badge>
                  <span><strong>{t.title}</strong><br /><span className="text-[var(--muted)]">{t.items.join(' · ')}</span></span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div>
          <Card className="mb-4">
            <SectionTitle title="Job & internship applications" sub="Funnel: Interested → Applied → Assessment → Interview → Offer / Accepted. Rejected stays visible — it is part of the record." />
            <div className="mb-3 flex flex-wrap gap-2">
              {funnel.map((f) => <Badge key={f.status} tone={f.count ? 'blue' : 'neutral'}>{f.status}: {f.count}</Badge>)}
            </div>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <Field label="Company"><input className={inputCls} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="e.g. Acme Analytics" /></Field>
              <Field label="Role">
                <select className={inputCls} value={role} onChange={(e) => setRole(e.target.value)}>
                  {CAREER_ROLES.map((r) => <option key={r.role} value={r.role}>{r.role}</option>)}
                  <option value="Internship">Internship</option>
                </select>
              </Field>
              <Field label="Status">
                <select className={inputCls} value={status} onChange={(e) => setStatus(e.target.value as typeof status)}>
                  {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                </select>
              </Field>
              <Field label="Notes (optional)"><input className={inputCls} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Referral from…" /></Field>
            </div>
            <Btn onClick={() => { if (!company.trim()) return; s.addApplication({ company: company.trim(), role, status, appliedDate: new Date().toISOString().slice(0, 10), notes: notes.trim() || undefined }); setCompany(''); setNotes('') }}>Add application</Btn>
            {s.applications.length === 0 ? <p className="mt-3 text-sm text-[var(--muted)]">No applications yet. Add internships and jobs as you apply — the funnel is tracked here.</p> : (
              <ul className="mt-3 space-y-2">
                {s.applications.map((a) => (
                  <li key={a.id} className="rounded-lg border p-3 text-sm">
                    <div className="flex items-center justify-between gap-2">
                      <span><strong>{a.company}</strong> · {a.role}<span className="block text-xs text-[var(--muted)]">Applied {a.appliedDate}{a.notes ? ` · ${a.notes}` : ''}</span></span>
                      <span className="flex items-center gap-2">
                        <select className="rounded border bg-[var(--surface)] px-2 py-1 text-xs" value={a.status} onChange={(e) => s.updateApplication(a.id, { status: e.target.value as typeof status })}>
                          {STATUSES.map((st) => <option key={st} value={st}>{st}</option>)}
                        </select>
                        <button className="text-xs text-red-600 hover:underline" onClick={() => s.deleteApplication(a.id)}>Delete</button>
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card>
            <SectionTitle title="Portfolio" sub="Completed projects with live links and documentation." />
            {portfolio.length === 0 ? <p className="text-sm text-[var(--muted)]">No completed projects yet. Finish a project in the Projects page — completed projects with a quality checklist appear here automatically.</p> : (
              <ul className="space-y-2">
                {portfolio.map((p) => (
                  <li key={p.id} className="rounded-lg border p-3 text-sm">
                    <strong>{p.name}</strong> · {p.category}
                    <span className="block text-[var(--muted)]">{p.problem}</span>
                    {p.liveUrl ? <a href={p.liveUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline">Live demo →</a> : null}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-[var(--muted)]">Required track for each role is listed under Readiness. A project only counts toward a role when its course sits in that role's tracks.</p>
            <p className="mt-1 text-xs text-[var(--muted)]">Tracks in this app: {TRACKS.map((t) => `Track ${t.id} — ${t.title}`).join(' · ')}</p>
          </Card>
        </div>
      </div>
    </div>
  )
}
