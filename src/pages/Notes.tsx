import { useMemo, useState } from 'react'
import { ALL_COURSES, courseById } from '../data/curriculum'
import { useStore } from '../lib/store'
import { Badge, Btn, Card, Crumb, EmptyState, Field, SectionTitle, inputCls } from '../components/ui'

const CATEGORIES = ['Python', 'SQL', 'Mathematics', 'Statistics', 'Machine Learning', 'Deep Learning', 'Projects', 'University', 'Interview preparation', 'General knowledge']

type TemplateKey = 'cornell' | 'feynman' | 'technical'

const TEMPLATES: Record<TemplateKey, { label: string; body: string }> = {
  cornell: {
    label: 'Cornell',
    body: `# Topic — Cornell notes

## Cues (questions / keywords)
- What is…?
- Why does it matter?
- How is it different from…?

## Notes
- Key idea:
- Detail:
- Detail:

## Summary (in your own words, 2–3 lines)

`,
  },
  feynman: {
    label: 'Feynman',
    body: `# Topic — Feynman technique

## Explain it like I'm 12
(Write the idea in the simplest words you can, no jargon.)

## Analogy
(What everyday thing works like this?)

## Where I got stuck
(What part could I NOT explain simply? That's the gap.)

## Simplified version (second pass)
(After re-reading: explain it again, simpler.)

`,
  },
  technical: {
    label: 'Technical',
    body: `# Topic

## Concept
(What is it, precisely?)

## Why it matters
(Where is it used, and what breaks without it?)

## Example
(One concrete worked example.)

## Common mistakes
-
-

## Questions
- ?
`,
  },
}

function wordCount(text: string): number {
  const w = text.trim().split(/\s+/).filter(Boolean)
  return text.trim() === '' ? 0 : w.length
}

export default function NotesPage() {
  const s = useStore()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [tagFilter, setTagFilter] = useState<string | null>(null)
  const [favOnly, setFavOnly] = useState(false)
  const [courseFilter, setCourseFilter] = useState('all')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState(CATEGORIES[0])
  const [tags, setTags] = useState('')
  const [courseId, setCourseId] = useState('')
  const [lesson, setLesson] = useState('')
  const [saved, setSaved] = useState(false)

  const allTags = useMemo(() => {
    const counts = new Map<string, number>()
    for (const n of s.notes) for (const t of n.tags) counts.set(t, (counts.get(t) ?? 0) + 1)
    return [...counts.entries()].sort((a, b) => b[1] - a[1])
  }, [s.notes])

  const linkedCourse = courseId ? courseById(courseId) : undefined

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return s.notes.filter((n) =>
      (cat === 'all' || n.category === cat) &&
      (courseFilter === 'all' || n.courseId === courseFilter) &&
      (!favOnly || n.favorite) &&
      (!tagFilter || n.tags.includes(tagFilter)) &&
      (needle === '' ||
        n.title.toLowerCase().includes(needle) ||
        n.body.toLowerCase().includes(needle) ||
        n.tags.some((t) => t.toLowerCase().includes(needle))),
    ).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
  }, [s.notes, cat, courseFilter, favOnly, tagFilter, q])

  const selected = selectedId ? s.notes.find((n) => n.id === selectedId) : undefined
  const totalWords = s.notes.reduce((n, x) => n + wordCount(x.body), 0)

  const openNew = () => {
    setSelectedId(null); setTitle(''); setBody(''); setCategory(CATEGORIES[0])
    setTags(''); setCourseId(''); setLesson(''); setSaved(false)
  }
  const openNote = (id: string) => {
    const n = s.notes.find((x) => x.id === id)
    if (!n) return
    setSelectedId(id); setTitle(n.title); setBody(n.body); setCategory(n.category)
    setTags(n.tags.join(', ')); setCourseId(n.courseId ?? ''); setLesson(n.lesson ?? ''); setSaved(false)
  }
  const applyTemplate = (key: TemplateKey) => {
    const tpl = TEMPLATES[key].body
    setBody((prev) => (prev.trim() === '' ? tpl : `${prev.replace(/\s+$/, '')}\n\n${tpl}`))
    setSaved(false)
  }
  const save = () => {
    if (!title.trim()) return
    const tagList = tags.split(',').map((t) => t.trim()).filter(Boolean)
    const link = courseId ? { courseId, lesson: lesson || undefined } : { courseId: undefined, lesson: undefined }
    if (selectedId) s.updateNote(selectedId, { title: title.trim(), body, category, tags: tagList, ...link })
    else s.addNote({ title: title.trim(), body, category, tags: tagList, favorite: false, ...link })
    setSaved(true)
  }
  const del = () => {
    if (!selected) return
    if (!window.confirm(`Delete note "${selected.title}"? This cannot be undone.`)) return
    s.deleteNote(selected.id)
    openNew()
  }

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Notes' }]} />
      <SectionTitle
        title="Notes & Knowledge Vault"
        sub={`${s.notes.length} note${s.notes.length === 1 ? '' : 's'} · ${totalWords.toLocaleString()} words · ${s.notes.filter((n) => n.favorite).length} favourite${s.notes.filter((n) => n.favorite).length === 1 ? '' : 's'}`}
        right={<Btn onClick={openNew}>+ New note</Btn>}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        {/* ---- List / filters ---- */}
        <Card>
          <div className="mb-3 space-y-2">
            <input className={inputCls} placeholder="Search title, body, tags…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div className="flex gap-2">
              <select className={inputCls} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category filter">
                <option value="all">All categories</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <select className={inputCls} value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} aria-label="Course filter">
                <option value="all">All courses</option>
                {ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.title}</option>)}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFavOnly((v) => !v)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium ${favOnly ? 'border-amber-400 bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300' : 'hover:bg-[var(--surface-muted)]'}`}
              >
                ★ Favourites only
              </button>
              {tagFilter ? (
                <button onClick={() => setTagFilter(null)} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:bg-[var(--surface-muted)]">
                  Tag: {tagFilter} ✕
                </button>
              ) : null}
            </div>
            {allTags.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {allTags.map(([t, count]) => (
                  <button
                    key={t}
                    onClick={() => setTagFilter((cur) => (cur === t ? null : t))}
                    className={`rounded-full px-2 py-0.5 text-xs ${tagFilter === t ? 'bg-[var(--accent)] text-white' : 'bg-[var(--surface-muted)] text-[var(--muted)] hover:text-[var(--text)]'}`}
                  >
                    #{t} ({count})
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          {s.notes.length === 0 ? (
            <EmptyState
              title="No notes yet"
              body="Create your first note. Pick a template — Cornell, Feynman or Technical — link it to a course and lesson, and it will live here, searchable by title, body or tag."
              action={<Btn onClick={() => { openNew(); setBody(TEMPLATES.technical.body) }}>Start with Technical template</Btn>}
            />
          ) : list.length === 0 ? (
            <EmptyState title="No notes match" body="Try a different search, tag, category or course — or clear the filters to see all notes." action={<Btn variant="outline" onClick={() => { setQ(''); setCat('all'); setCourseFilter('all'); setTagFilter(null); setFavOnly(false) }}>Clear filters</Btn>} />
          ) : (
            <ul className="max-h-[60vh] space-y-1 overflow-y-auto pr-1">
              {list.map((n) => {
                const c = n.courseId ? courseById(n.courseId) : undefined
                return (
                  <li key={n.id}>
                    <button onClick={() => openNote(n.id)} className={`w-full rounded-lg px-3 py-2 text-left hover:bg-[var(--surface-muted)] ${selectedId === n.id ? 'bg-[var(--accent-soft)]' : ''}`}>
                      <span className="block font-medium">{n.favorite ? '★ ' : ''}{n.title}</span>
                      <span className="block text-xs text-[var(--muted)]">
                        {n.category} · {wordCount(n.body)} words · updated {n.updatedAt.slice(0, 10)}
                      </span>
                      {c ? <span className="block truncate text-xs text-[var(--accent)]">{c.id} — {c.title}{n.lesson ? ` · ${n.lesson}` : ''}</span> : null}
                      {n.tags.length > 0 ? <span className="mt-0.5 flex flex-wrap gap-1">{n.tags.map((t) => <Badge key={t}>{t}</Badge>)}</span> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </Card>

        {/* ---- Editor ---- */}
        <Card className="lg:col-span-2">
          <div className="mb-3 grid gap-2 sm:grid-cols-2">
            <Field label="Title"><input className={inputCls} value={title} onChange={(e) => { setTitle(e.target.value); setSaved(false) }} placeholder="Note title" /></Field>
            <Field label="Category"><select className={inputCls} value={category} onChange={(e) => setCategory(e.target.value)}>{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select></Field>
            <Field label="Linked course">
              <select className={inputCls} value={courseId} onChange={(e) => { setCourseId(e.target.value); setLesson(''); setSaved(false) }}>
                <option value="">No course link</option>
                {ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.title}</option>)}
              </select>
            </Field>
            <Field label="Linked lesson">
              <select className={inputCls} value={lesson} disabled={!linkedCourse} onChange={(e) => { setLesson(e.target.value); setSaved(false) }}>
                <option value="">{linkedCourse ? 'Whole course (no single lesson)' : 'Pick a course first'}</option>
                {linkedCourse?.topics.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </Field>
            <Field label="Tags (comma separated)"><input className={inputCls} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="python, pandas" /></Field>
            <div className="flex items-end gap-2 pb-0.5">
              <span className="text-xs text-[var(--muted)]">{wordCount(body)} words · {selected ? `updated ${selected.updatedAt.slice(0, 10)}` : 'new note'}</span>
            </div>
          </div>

          <div className="mb-2 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--muted)]">Templates:</span>
            {(Object.keys(TEMPLATES) as TemplateKey[]).map((k) => (
              <button key={k} onClick={() => applyTemplate(k)} className="rounded-full border px-2.5 py-1 text-xs font-medium hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]">
                {TEMPLATES[k].label}
              </button>
            ))}
            <span className="text-xs text-[var(--muted)]">(inserts into the body; empty body is replaced)</span>
          </div>

          <Field label="Body (Markdown — headings, lists, code blocks, $LaTeX$ formulas)">
            <textarea className={inputCls + ' font-mono'} rows={16} value={body} onChange={(e) => { setBody(e.target.value); setSaved(false) }} placeholder="Write in Markdown…" />
          </Field>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Btn onClick={save} className={!title.trim() ? 'opacity-50' : ''}>Save note</Btn>
            {selected ? <Btn variant="ghost" onClick={() => s.updateNote(selected.id, { favorite: !selected.favorite })}>{selected.favorite ? '★ Unfavourite' : '☆ Favourite'}</Btn> : null}
            {selected ? <Btn variant="danger" onClick={del}>Delete</Btn> : null}
            <span className="text-xs text-[var(--muted)]">{saved ? '✓ Saved' : body || title ? 'Unsaved changes' : ''}</span>
          </div>
          {selected && selected.tags.length > 0 ? <div className="mt-3 flex flex-wrap gap-1">{selected.tags.map((t) => <Badge key={t}>{t}</Badge>)}</div> : null}
        </Card>
      </div>
    </div>
  )
}
