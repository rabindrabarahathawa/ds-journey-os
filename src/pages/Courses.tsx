import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, ExternalLink, FileText, Lock } from 'lucide-react'
import { ALL_COURSES, TRACKS, courseById } from '../data/curriculum'
import { searchLinkForLesson, videoForLesson } from '../data/lessonVideos'
import { notesPdfForLesson } from '../data/lessonNotes'
import { VideoPlayer } from '../components/VideoPlayer'
import { useStore } from '../lib/store'
import { STATUS_LABELS, STATUS_ORDER, courseProgress, getLessonProgress, isMasteryEligible, missingPrerequisites } from '../lib/utils'
import type { LessonStatus } from '../lib/types'
import { Badge, Btn, Card, Crumb, EmptyState, Field, ProgressBar, SectionTitle, inputCls } from '../components/ui'

export function CourseCard({ id }: { id: string }) {
  const s = useStore()
  const c = courseById(id)
  if (!c) return null
  const p = courseProgress(s.lessonProgress, id)
  return (
    <Link to={`/courses/${id}`}>
      <Card className="h-full transition-shadow hover:shadow-md">
        <div className="flex items-start justify-between gap-2">
          <Badge tone={c.priority === 4 ? 'purple' : c.priority <= 2 ? 'blue' : 'neutral'}>P{c.priority} · Track {c.track}</Badge>
          <span className="text-xs text-[var(--muted)]">{c.difficulty}</span>
        </div>
        <h3 className="mt-2 font-semibold leading-snug">{c.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-[var(--muted)]">{c.description}</p>
        <div className="mt-3 flex items-center gap-2 text-xs text-[var(--muted)]">
          <Clock size={13} /> {c.durationHours}h · {c.topics.length} lessons
        </div>
        <div className="mt-2"><ProgressBar value={p.pct} /></div>
        <p className="mt-1 text-xs text-[var(--muted)]">{p.done}/{p.total} lessons · {p.mastered} mastered</p>
      </Card>
    </Link>
  )
}

export function CoursesPage() {
  const [track, setTrack] = useState('all')
  const [q, setQ] = useState('')
  const list = useMemo(() => ALL_COURSES.filter((c) =>
    (track === 'all' || c.track === track) &&
    (q === '' || c.title.toLowerCase().includes(q.toLowerCase()) || c.description.toLowerCase().includes(q.toLowerCase()))), [track, q])
  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Courses' }]} />
      <SectionTitle title="Courses" sub={`${ALL_COURSES.length} courses across 9 tracks. Progress is real — nothing is pre-completed.`} />
      <div className="mb-4 flex flex-wrap gap-2">
        <input className={inputCls + ' max-w-xs'} placeholder="Search courses…" value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls + ' w-auto'} value={track} onChange={(e) => setTrack(e.target.value)}>
          <option value="all">All tracks</option>
          {TRACKS.map((t) => <option key={t.id} value={t.id}>{t.label} — {t.title}</option>)}
        </select>
      </div>
      {list.length === 0 ? <EmptyState title="No courses match" body="Try a different search or track filter." /> : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => <CourseCard key={c.id} id={c.id} />)}
        </div>
      )}
    </div>
  )
}

const EVIDENCE_LABELS: { key: 'understanding' | 'practice' | 'assessment' | 'revision' | 'implementation'; label: string }[] = [
  { key: 'understanding', label: 'I can explain it' },
  { key: 'practice', label: 'I practised it' },
  { key: 'assessment', label: 'I passed an assessment' },
  { key: 'revision', label: 'I revised it' },
  { key: 'implementation', label: 'I implemented it independently' },
]

export function CourseDetailPage() {
  const { courseId } = useParams()
  const s = useStore()
  const course = courseId ? courseById(courseId) : undefined
  const [showMaster, setShowMaster] = useState(false)
  if (!course) return <EmptyState title="Course not found" body="The course id in the URL does not exist." action={<Link to="/courses"><Btn>All courses</Btn></Link>} />
  const p = courseProgress(s.lessonProgress, course.id)
  const missing = missingPrerequisites(s.lessonProgress, course.id)
  const prereqNames = course.prerequisites.map((id) => courseById(id)?.title ?? id)

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Courses', to: '/courses' }, { label: course.title }]} />
      <Link to="/courses" className="mb-3 inline-flex items-center gap-1 text-sm text-[var(--muted)] hover:text-[var(--accent)]"><ArrowLeft size={15} /> Back to courses</Link>
      <div className="mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="blue">Track {course.track}</Badge>
          <Badge tone={course.priority === 4 ? 'purple' : 'neutral'}>Priority P{course.priority}</Badge>
          <Badge>{course.difficulty}</Badge>
          <span className="text-sm text-[var(--muted)]">~{course.durationHours} hours · {course.topics.length} lessons</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold">{course.title}</h1>
        <p className="mt-1 max-w-3xl text-sm text-[var(--muted)]">{course.description}</p>
      </div>

      {missing.length > 0 ? (
        <Card className="mb-4 border-amber-300 bg-amber-50 dark:bg-amber-950/40">
          <p className="flex items-start gap-2 text-sm font-medium text-amber-800 dark:text-amber-200">
            <AlertTriangle size={17} className="mt-0.5 shrink-0" />
            Prerequisite warning — {missing.map((id) => courseById(id)?.title ?? id).join(', ')} {missing.length === 1 ? 'is' : 'are'} below 70% complete.
          </p>
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">You can still study this course (override allowed), but foundations first is the faster path. Missing prerequisites are shown, not hidden.</p>
        </Card>
      ) : null}

      {prereqNames.length > 0 ? (
        <p className="mb-4 flex items-center gap-1.5 text-sm text-[var(--muted)]"><Lock size={14} /> Prerequisites: {prereqNames.join(' · ')}</p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="mb-4">
            <SectionTitle title="Lessons" sub="Set a status per lesson. Mastered requires all five evidence checks — opening a lesson never masters it." right={<span className="text-sm text-[var(--muted)]">{p.done}/{p.total} done · {p.mastered} mastered</span>} />
            <ProgressBar value={p.pct} className="mb-4" />
            <ul className="divide-y">
              {course.topics.map((lesson) => {
                const lp = getLessonProgress(s.lessonProgress, course.id, lesson)
                const status: LessonStatus = lp?.status ?? 'not-started'
                const eligible = isMasteryEligible(lp)
                return (
                  <li key={lesson} className="py-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-medium">{lesson}</span>
                      <span className="flex items-center gap-2">
                        <Link
                          to={`/exam/lesson/${encodeURIComponent(`${course.id}|${lesson}`)}`}
                          className="rounded-lg border px-2 py-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--surface)]"
                        >
                          Take quiz
                        </Link>
                        <Badge tone={status === 'mastered' ? 'green' : status === 'completed' ? 'blue' : status === 'needs-revision' ? 'amber' : 'neutral'}>{STATUS_LABELS[status]}</Badge>
                        <select
                          className="rounded-lg border bg-[var(--surface)] px-2 py-1 text-xs"
                          value={status}
                          onChange={(e) => {
                            const v = e.target.value as LessonStatus
                            if (v === 'mastered' && !eligible) { setShowMaster(true); return }
                            s.setLessonStatus(course.id, lesson, v)
                          }}
                        >
                          {STATUS_ORDER.map((st) => <option key={st} value={st}>{STATUS_LABELS[st]}</option>)}
                        </select>
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap gap-3">
                      {EVIDENCE_LABELS.map((ev) => (
                        <label key={ev.key} className="flex cursor-pointer items-center gap-1.5 text-xs text-[var(--muted)]">
                          <input
                            type="checkbox"
                            checked={lp?.evidence[ev.key] ?? false}
                            onChange={(e) => s.setLessonEvidence(course.id, lesson, ev.key, e.target.checked)}
                          />
                          {ev.label}
                        </label>
                      ))}
                      {eligible && status !== 'mastered' ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600"><CheckCircle2 size={13} /> Mastery eligible — you may now mark it Mastered.</span> : null}
                    </div>
                    {(() => {
                      const notesUrl = notesPdfForLesson(course.id, lesson)
                      return notesUrl ? (
                        <a href={notesUrl} target="_blank" rel="noreferrer" className="mb-2 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline">
                          <FileText size={13} /> Lesson Notes (PDF)
                        </a>
                      ) : null
                    })()}
                    {(() => {
                      const v = videoForLesson(course.id, lesson)
                      const alt = v?.extraVideos?.[0]
                      return v ? (
                        <>
                          <VideoPlayer video={v} alternative={alt} />
                          {v.extraVideos && v.extraVideos.length > 0 ? (
                            <div className="mt-2">
                              <p className="text-xs font-medium text-[var(--muted)]">
                                More videos for this lesson ({v.extraVideos.length}) — watch in order, all play in-app:
                              </p>
                              {v.extraVideos.map((ev) => <VideoPlayer key={ev.youtubeId} video={ev} />)}
                            </div>
                          ) : null}
                          {v.resources && v.resources.length > 0 ? (
                            <div className="mt-2 flex flex-wrap gap-3">
                              {v.resources.map((r) => (
                                <a key={r.url} href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline">
                                  {r.title} <ExternalLink size={12} />
                                </a>
                              ))}
                            </div>
                          ) : null}
                        </>
                      ) : (
                        <div className="mt-2">
                          <p className="text-xs text-[var(--muted)]">Video pending — no verified best video found for this lesson yet. It will be added when one is verified, never faked.</p>
                          {(() => {
                            const sl = searchLinkForLesson(course.id, lesson)
                            return sl ? (
                              <a href={sl.url} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--accent)] hover:underline">
                                {sl.title} <ExternalLink size={12} />
                              </a>
                            ) : null
                          })()}
                        </div>
                      )
                    })()}
                  </li>
                )
              })}
            </ul>
            {showMaster ? (
              <p className="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                Not yet eligible for Mastered: tick all five evidence checks first (understanding, practice, assessment, revision, independent implementation). This is deliberate — watching or opening a lesson is not mastery.
                <button className="ml-2 underline" onClick={() => setShowMaster(false)}>Dismiss</button>
              </p>
            ) : null}
          </Card>

          <Card>
            <SectionTitle title="Learning objectives" />
            <ul className="list-disc space-y-1 pl-5 text-sm text-[var(--muted)]">
              {course.objectives.map((o) => <li key={o}>{o}</li>)}
            </ul>
          </Card>
        </div>

        <div>
          <Card className="mb-4">
            <SectionTitle title="Resources" sub="Open, don't auto-complete. Marking a resource completed requires finishing it." />
            <ul className="space-y-2">
              {course.resources.map((r) => (
                <li key={r.title}>
                  <a href={r.url} target="_blank" rel="noreferrer" className="flex items-center gap-1.5 text-sm text-[var(--accent)] hover:underline">{r.title} <ExternalLink size={13} /></a>
                  <span className="text-xs text-[var(--muted)]">{r.kind}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <Field label="Add your own resource">
                <input className={inputCls} placeholder="Title + URL — use Resource Library" disabled />
              </Field>
              <Link to="/notes" className="mt-2 inline-block text-sm text-[var(--accent)] hover:underline">Add resources in the Resource Library →</Link>
            </div>
          </Card>
          {course.project ? (
            <Card>
              <SectionTitle title="Suggested project" />
              <p className="text-sm text-[var(--muted)]">{course.project}</p>
              <Link to="/projects" className="mt-2 inline-block text-sm text-[var(--accent)] hover:underline">Open Projects →</Link>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  )
}
