import { useMemo, useState } from 'react'
import { CAREER_ROLES, SKILL_CATEGORIES } from '../data/curriculum'
import { useStore } from '../lib/store'
import type { Skill } from '../lib/types'
import { Badge, Card, Crumb, Field, SectionTitle, inputCls } from '../components/ui'

const LEVELS = ['Beginner', 'Basic', 'Intermediate', 'Advanced', 'Professional']
/** The evidence gate: Advanced (4) and Professional (5) need at least 2 entries. */
const EVIDENCE_REQUIRED = 2

/** Suggested next action, derived only from this skill's real stored fields. */
function suggestedNextAction(skill: Skill): string {
  if (skill.level >= 4 && skill.evidence.length < EVIDENCE_REQUIRED) {
    return `Add ${EVIDENCE_REQUIRED - skill.evidence.length} more evidence entr${EVIDENCE_REQUIRED - skill.evidence.length === 1 ? 'y' : 'ies'} (project, exam, deployed app) or lower the level — ${LEVELS[skill.level - 1]} needs ${EVIDENCE_REQUIRED}.`
  }
  if (skill.level <= 2) {
    return 'Practise deliberately: complete a lesson or exam using this skill, then add the work as evidence.'
  }
  if (skill.confidence < skill.level) {
    return `Confidence (${skill.confidence}/5) is below the level (${skill.level}/5) — practise and re-rate honestly before raising it.`
  }
  if (skill.level === 3) {
    return 'Ship one real project using this skill and add it as evidence to earn Advanced.'
  }
  if (skill.level === 4) {
    return 'Hold it: use this skill in a deployed project or teach it to someone, and keep evidence current.'
  }
  return 'Maintain it: use it in real work regularly and refresh evidence when you ship something new.'
}

export default function SkillsPage() {
  const s = useStore()
  const [filter, setFilter] = useState('all')
  const [evidenceInput, setEvidenceInput] = useState<Record<string, string>>({})

  const list = s.skills.filter((x) => filter === 'all' || x.category === filter)
  const advanced = s.skills.filter((x) => x.level >= 4)
  const gateHonest = advanced.filter((x) => x.evidence.length >= EVIDENCE_REQUIRED)

  // Per-category averages from real levels.
  const categoryStats = useMemo(() => {
    const groups = new Map<string, Skill[]>()
    for (const sk of s.skills) {
      const arr = groups.get(sk.category) ?? []
      arr.push(sk)
      groups.set(sk.category, arr)
    }
    return [...groups.entries()]
      .map(([category, skills]) => ({
        category,
        count: skills.length,
        avg: skills.reduce((n, x) => n + x.level, 0) / skills.length,
        atAdvanced: skills.filter((x) => x.level >= 4).length,
      }))
      .sort((a, b) => b.avg - a.avg)
  }, [s.skills])

  // Weakest skills: lowest level, then lowest confidence.
  const weakest = useMemo(
    () => [...s.skills].sort((a, b) => a.level - b.level || a.confidence - b.confidence).slice(0, 3),
    [s.skills],
  )
  const overallAvg = s.skills.length
    ? (s.skills.reduce((n, x) => n + x.level, 0) / s.skills.length).toFixed(1)
    : '—'

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Skill Matrix' }]} />
      <SectionTitle
        title="Skill Matrix — evidence-based"
        sub={`Levels: 1 Beginner, 2 Basic, 3 Intermediate, 4 Advanced, 5 Professional. Advanced and Professional REQUIRE at least ${EVIDENCE_REQUIRED} evidence entries — a completed course alone never raises a skill. Evidence is internal only (project / exam / note) — never claim an external certificate.`}
      />

      {/* Category averages + weakest skills — all from real levels. */}
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Card className="anim-fade-up hover-lift">
          <h3 className="font-semibold">Average level by category</h3>
          <p className="text-xs text-[var(--muted)]">Overall average: {overallAvg} / 5 across {s.skills.length} skills · {gateHonest.length} of {advanced.length} Advanced/Professional skills are evidence-backed</p>
          <ul className="mt-3 space-y-2">
            {categoryStats.map((c) => (
              <li key={c.category} className="flex items-center gap-3">
                <span className="w-36 shrink-0 truncate text-xs font-medium">{c.category}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-[var(--surface-muted)]">
                  <span className="anim-bar block h-full rounded-full bg-[var(--accent)]" style={{ width: `${(c.avg / 5) * 100}%` }} />
                </span>
                <span className="w-16 shrink-0 text-right text-xs text-[var(--muted)]">{c.avg.toFixed(1)} / 5 · {c.count}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card className="anim-fade-up hover-lift" >
          <h3 className="font-semibold">Weakest skills — start here</h3>
          <p className="text-xs text-[var(--muted)]">Lowest levels first. Raising one of these moves the average more than polishing a strength.</p>
          <ul className="mt-3 space-y-2">
            {weakest.map((sk) => (
              <li key={sk.id} className="flex items-start justify-between gap-3 rounded-lg border p-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{sk.name} <span className="text-xs text-[var(--muted)]">· {sk.category}</span></p>
                  <p className="mt-0.5 text-xs text-[var(--muted)]">{suggestedNextAction(sk)}</p>
                </div>
                <Badge tone="amber">{LEVELS[sk.level - 1]} · {sk.level}/5</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className={inputCls + ' w-auto'} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="all">All categories</option>
          {SKILL_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <span className="text-sm text-[var(--muted)]">{advanced.length} skill{advanced.length === 1 ? '' : 's'} at Advanced/Professional · {gateHonest.length} with {EVIDENCE_REQUIRED}+ evidence</span>
      </div>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((skill) => {
          const needsEvidence = skill.level >= 4 && skill.evidence.length < EVIDENCE_REQUIRED
          return (
            <Card key={skill.id} className="anim-fade-up hover-lift" >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold">{skill.name}</h3>
                  <p className="text-xs text-[var(--muted)]">{skill.category}</p>
                </div>
                <Badge tone={skill.level >= 4 ? 'green' : skill.level >= 3 ? 'blue' : 'neutral'}>{LEVELS[skill.level - 1]}</Badge>
              </div>
              <div className="mt-3 flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    onClick={() => {
                      if (n >= 4 && skill.evidence.length < EVIDENCE_REQUIRED) {
                        alert(`Evidence gate: add at least ${EVIDENCE_REQUIRED} evidence entries (project, assessment, deployed app, research note) before marking Advanced or Professional. This skill has ${skill.evidence.length}.`)
                        return
                      }
                      s.updateSkill(skill.id, { level: n })
                    }}
                    className={`h-2 flex-1 rounded-full transition-colors ${n <= skill.level ? 'bg-[var(--accent)]' : 'bg-[var(--surface-muted)] hover:bg-[var(--border)]'}`}
                    title={`Level ${n} — ${LEVELS[n - 1]}${n >= 4 ? ` (needs ${EVIDENCE_REQUIRED} evidence)` : ''}`}
                    aria-label={`Set ${skill.name} to level ${n}, ${LEVELS[n - 1]}`}
                  />
                ))}
              </div>
              <p className="mt-1.5 text-xs text-[var(--muted)]">Level {skill.level}/5 · {LEVELS[skill.level - 1]}{skill.level >= 4 ? ` · evidence ${skill.evidence.length}/${EVIDENCE_REQUIRED} required` : ''}</p>
              <div className="mt-3">
                <Field label="Confidence (1–5)">
                  <input type="range" min={1} max={5} value={skill.confidence} onChange={(e) => s.updateSkill(skill.id, { confidence: Number(e.target.value) })} className="w-full" />
                </Field>
              </div>
              <div className="mt-2">
                <p className="text-xs font-medium text-[var(--muted)]">Evidence ({skill.evidence.length}{skill.level >= 4 ? ` / ${EVIDENCE_REQUIRED} required` : ''})</p>
                {skill.evidence.length === 0 ? <p className="text-xs text-[var(--muted)]">No evidence yet — link a project, assessment or deployed app.</p> : (
                  <ul className="mt-1 space-y-1">
                    {skill.evidence.map((ev, j) => <li key={j} className="flex items-center justify-between gap-2 text-xs"><span>• {ev}</span><button className="text-red-600 hover:underline" onClick={() => s.updateSkill(skill.id, { evidence: skill.evidence.filter((_, k) => k !== j) })}>Remove</button></li>)}
                  </ul>
                )}
                <div className="mt-2 flex gap-2">
                  <input className={inputCls} placeholder="e.g. House Price Prediction project" value={evidenceInput[skill.id] ?? ''} onChange={(e) => setEvidenceInput((p) => ({ ...p, [skill.id]: e.target.value }))} />
                  <button className="shrink-0 rounded-lg bg-[var(--accent)] px-3 py-2 text-sm text-white" onClick={() => { const v = (evidenceInput[skill.id] ?? '').trim(); if (!v) return; s.updateSkill(skill.id, { evidence: [...skill.evidence, v] }); setEvidenceInput((p) => ({ ...p, [skill.id]: '' })) }}>Add</button>
                </div>
                {needsEvidence ? <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">This skill is marked {LEVELS[skill.level - 1]} but has only {skill.evidence.length} of {EVIDENCE_REQUIRED} required evidence entries. Add evidence or lower the level — the matrix must stay honest.</p> : null}
              </div>
              <div className="mt-3 rounded-lg bg-[var(--surface-muted)] p-2.5">
                <p className="text-xs font-medium">Suggested next action</p>
                <p className="mt-0.5 text-xs text-[var(--muted)]">{suggestedNextAction(skill)}</p>
              </div>
              <Field label="Your own next action (optional)">
                <input className={inputCls} value={skill.nextAction ?? ''} placeholder="e.g. Build a RAG app" onChange={(e) => s.updateSkill(skill.id, { nextAction: e.target.value })} />
              </Field>
            </Card>
          )
        })}
      </div>

      <Card className="mt-6">
        <SectionTitle title="Career readiness — learning progress vs professional experience" sub="Readiness here is a checklist, not a job title. Senior roles require real professional experience — never courses alone." />
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {CAREER_ROLES.map((r) => {
            const matched = r.requiredSkills.filter((req) => s.skills.some((sk) => sk.name === req && sk.level >= 3))
            const pct = Math.round((matched.length / r.requiredSkills.length) * 100)
            return (
              <div key={r.role} className="rounded-lg border p-3">
                <div className="flex items-center justify-between"><h4 className="font-semibold">{r.role}</h4><Badge tone={pct >= 80 ? 'green' : pct >= 40 ? 'blue' : 'neutral'}>{pct}%</Badge></div>
                <p className="mt-1 text-sm text-[var(--muted)]">{r.readinessNote}</p>
                <p className="mt-2 text-xs text-[var(--muted)]">Skills at Intermediate+: {matched.join(', ') || 'none yet'}</p>
                <p className="text-xs text-[var(--muted)]">Missing: {r.requiredSkills.filter((req) => !matched.includes(req)).join(', ') || 'none'}</p>
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}
