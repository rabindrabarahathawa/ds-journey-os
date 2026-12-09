import { useMemo, useState } from 'react'
import { ALL_COURSES, TRACKS, courseById } from '../data/curriculum'
import { videoForLesson } from '../data/lessonVideos'
import { useStore } from '../lib/store'
import { courseProgress, todayStr } from '../lib/utils'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { Badge, Btn, Card, Crumb, Field, SectionTitle, inputCls } from '../components/ui'

interface Msg { role: 'user' | 'assistant'; text: string; source: 'ai' | 'local' | 'system'; model?: string }

interface LessonCtx {
  courseId: string
  courseTitle: string
  track: string
  lesson: string
  videoTitle?: string
  videoChannel?: string
  videoUrl?: string
  status: string
  confidence: number
  evidenceDone: string[]
  evidenceMissing: string[]
}

/**
 * AI Learning Assistant.
 * - When Supabase is configured AND the `ai-assistant` Edge Function has a
 *   server-side API key, it calls the function (key never touches the browser).
 * - Otherwise it answers with a LOCAL rule-based engine over the user's REAL
 *   learning records, clearly labelled "Local suggestion — not AI".
 * It never fabricates an AI response.
 * - "Ask about this lesson" attaches the picked lesson (with its video and
 *   the user's real progress on it) to the context sent to the Edge Function.
 *   The function itself is unchanged — it already accepts any `context`.
 */
export default function AssistantPage() {
  const s = useStore()
  const [messages, setMessages] = useState<Msg[]>([
    { role: 'assistant', text: 'I can explain topics at beginner, intermediate or advanced level, make practice questions, build a weekly plan, and find your weak topics — from your actual records. Ask me something, or try “what should I learn next?”', source: 'system' },
  ])
  const [input, setInput] = useState('')
  const [level, setLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner')
  const [busy, setBusy] = useState(false)
  const [lessonCourseId, setLessonCourseId] = useState('')
  const [lessonTopic, setLessonTopic] = useState('')
  const [lessonCtx, setLessonCtx] = useState<LessonCtx | null>(null)

  const context = useMemo(() => {
    const weak = [...new Set(s.quizAttempts.flatMap((a) => a.weakTopics))]
    const nextCourse = ALL_COURSES.find((c) => { const p = courseProgress(s.lessonProgress, c.id); return p.pct > 0 && p.pct < 100 }) ?? ALL_COURSES[0]
    const overdue = s.tasks.filter((t) => t.dueDate && t.dueDate < todayStr() && t.status !== 'done')
    const revDue = s.flashcards.filter((f) => f.nextReview <= todayStr()).length
    return { weak, nextCourse, overdue, revDue }
  }, [s.quizAttempts, s.lessonProgress, s.tasks, s.flashcards])

  const lessonCourse = lessonCourseId ? courseById(lessonCourseId) : undefined

  /** Build the lesson context from real records: video (if verified),
   *  progress status, confidence and the 5 evidence checks. */
  const buildLessonCtx = (courseId: string, topic: string): LessonCtx | null => {
    const course = courseById(courseId)
    if (!course || !topic) return null
    const video = videoForLesson(courseId, topic)
    const p = s.lessonProgress[`${courseId}::${topic}`]
    const ev = p?.evidence ?? { understanding: false, practice: false, assessment: false, revision: false, implementation: false }
    const labels: Record<keyof typeof ev, string> = {
      understanding: 'Understanding', practice: 'Practice', assessment: 'Assessment', revision: 'Revision', implementation: 'Implementation',
    }
    return {
      courseId, courseTitle: course.title, track: course.track, lesson: topic,
      videoTitle: video?.title, videoChannel: video?.channel,
      videoUrl: video ? `https://www.youtube.com/watch?v=${video.youtubeId}` : undefined,
      status: p?.status ?? 'not-started', confidence: p?.confidence ?? 1,
      evidenceDone: (Object.keys(ev) as (keyof typeof ev)[]).filter((k) => ev[k]).map((k) => labels[k]),
      evidenceMissing: (Object.keys(ev) as (keyof typeof ev)[]).filter((k) => !ev[k]).map((k) => labels[k]),
    }
  }

  const pickLesson = (courseId: string, topic: string) => {
    setLessonCourseId(courseId)
    setLessonTopic(topic)
    setLessonCtx(buildLessonCtx(courseId, topic))
  }

  function localAnswer(q: string): string {
    const lower = q.toLowerCase()
    if (lessonCtx && (lower.includes(lessonCtx.lesson.toLowerCase()) || lower.startsWith('explain') || lower.includes('this lesson'))) {
      const c = lessonCtx
      return `Lesson: “${c.lesson}” — ${c.courseTitle} (Track ${c.track}).\nYour progress: ${c.status}, confidence ${c.confidence}/5. Evidence done: ${c.evidenceDone.length ? c.evidenceDone.join(', ') : 'none yet'}. Still missing: ${c.evidenceMissing.length ? c.evidenceMissing.join(', ') : 'nothing — all 5 checks done'}.\n${c.videoTitle ? `Video to watch: “${c.videoTitle}” (${c.videoChannel}).` : 'No verified video for this lesson yet — it is listed as video-pending.'}\nStart with the missing evidence: ${c.evidenceMissing[0] ?? 'mark it mastered in the course page'}. (Local summary from your real records — for a full AI explanation, connect the AI Edge Function in Settings.)`
    }
    if (lower.includes('next') || lower.includes('what should i learn')) {
      const c = context.nextCourse
      const nextLesson = c.topics.find((t) => { const p = s.lessonProgress[`${c.id}::${t}`]; return !p || p.status === 'not-started' }) ?? c.topics[0]
      return `Based on your records, learn next: ${c.title} — “${nextLesson}” (Priority P${c.priority}, Track ${c.track}). ${context.overdue.length ? `You also have ${context.overdue.length} overdue task(s) — clear the oldest first.` : ''} ${context.revDue ? `${context.revDue} revision card(s) are due today.` : ''}`
    }
    if (lower.includes('weak')) {
      return context.weak.length
        ? `Your weak topics from assessments: ${context.weak.join(', ')}. They are queued more often in Revision. Pick one and do 3 practice problems on it today.`
        : 'No weak topics recorded yet — record a quiz attempt in Assessments and I can find them.'
    }
    if (lower.includes('plan') || lower.includes('week')) {
      return `Weekly plan (from your records): Day 1–2: ${context.nextCourse.title} (2 lessons). Day 3: revision queue (${context.revDue} due). Day 4: coding practice. Day 5: project work. Day 6: assessment + weak-topic review. Day 7: rest + weekly review. Adjust in the Study Planner.`
    }
    if (lower.includes('explain')) {
      const course = ALL_COURSES.find((c) => lower.includes(c.title.toLowerCase()))
      if (course) {
        return `${level === 'beginner' ? 'In simple words' : level === 'intermediate' ? 'At intermediate level' : 'At advanced level'}: ${course.title} — ${course.description} Start with: ${course.topics[0]}. Objectives: ${course.objectives.join('; ')}. Open the course page for lessons and practice. (Local explanation from the curriculum — for a full AI explanation, connect the AI Edge Function in Settings.)`
      }
      return 'Tell me which topic to explain — e.g. “explain backpropagation” — and pick a level (beginner / intermediate / advanced).'
    }
    return `I can help with: “what should I learn next?”, “what are my weak topics?”, “make a weekly plan”, or “explain <topic>”. My answers use your real records. For full AI explanations, set up the AI Edge Function (see Settings) — otherwise these are local suggestions, not AI.`
  }

  const send = async (qOverride?: string) => {
    const q = (qOverride ?? input).trim()
    if (!q || busy) return
    setInput('')
    setMessages((m) => [...m, { role: 'user', text: q, source: 'local' }])
    setBusy(true)
    try {
      if (supabaseConfigured && supabase) {
        const { data, error } = await supabase.functions.invoke('ai-assistant', {
          body: {
            question: q, level,
            context: {
              weakTopics: context.weak,
              nextCourse: context.nextCourse.title,
              overdueTasks: context.overdue.map((t) => t.title),
              revisionDue: context.revDue,
              // Per-lesson context: the Edge Function puts this JSON into its
              // system prompt verbatim, so the AI answers about THIS lesson.
              ...(lessonCtx ? { lesson: lessonCtx } : {}),
            },
          },
        })
        if (!error && data?.answer) {
          setMessages((m) => [...m, { role: 'assistant', text: String(data.answer), source: 'ai', model: typeof data.model === 'string' ? data.model : undefined }])
          setBusy(false)
          return
        }
        const reason = (data as { error?: string } | null)?.error ?? error?.message ?? 'no answer'
        const note = reason.includes('AI not configured')
          ? 'AI is not configured yet — set GEMINI_API_KEY as a Supabase Edge Function secret (see Settings / DEPLOY.md).'
          : `AI service unavailable (${reason}).`
        setMessages((m) => [...m, { role: 'assistant', text: `${note} Falling back to a local suggestion — not AI.\n\n${localAnswer(q)}`, source: 'local' }])
      } else {
        setMessages((m) => [...m, { role: 'assistant', text: localAnswer(q), source: 'local' }])
      }
    } finally {
      setBusy(false)
    }
  }

  /** One click: ask the AI to explain the picked lesson, with its video and
   *  your progress on it already attached as context. */
  const askAboutLesson = () => {
    if (!lessonCtx) return
    const q = `Explain the lesson "${lessonCtx.lesson}" from the course "${lessonCtx.courseTitle}" (Track ${lessonCtx.track}) at ${level} level. My current status on it is ${lessonCtx.status} with confidence ${lessonCtx.confidence}/5. Give a step-by-step explanation with one worked example and 2 practice problems — do not do my homework for me.`
    void send(q)
  }

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'AI Learning Assistant' }]} />
      <SectionTitle title="AI Learning Assistant" sub="Explains, quizzes, plans and finds weak topics from your actual records. It helps you learn — it never does the work for you, and it never marks anything learned." />
      {!supabaseConfigured ? (
        <Card className="mb-4 border-amber-300 bg-amber-50 dark:bg-amber-950/40">
          <p className="text-sm"><strong>AI not configured.</strong> No Supabase project / AI key is connected, so answers below are <strong>local suggestions</strong> computed from your real records — not AI responses. To enable real AI (Gemini): create a Supabase project, deploy the <code>ai-assistant</code> Edge Function, set <code>GEMINI_API_KEY</code> as a server secret (<code>supabase secrets set GEMINI_API_KEY=…</code>), and add your Supabase URL + anon key to Cloudflare Pages env vars. See DEPLOY.md. Your API key is never put in frontend code.</p>
        </Card>
      ) : (
        <Card className="mb-4"><p className="text-sm">Supabase connected — the assistant calls the <code>ai-assistant</code> Edge Function (Gemini, server-side key — the key never reaches your browser). If the function has no key configured, it falls back to labelled local suggestions.</p></Card>
      )}

      <Card className="mb-4">
        <SectionTitle title="Ask about this lesson" sub="Pick a course, then a lesson. The question is sent with that lesson, its video and your progress on it — so the answer is about your actual lesson, not a generic topic." />
        <div className="grid gap-2 md:grid-cols-2">
          <Field label="Course">
            <select className={inputCls} value={lessonCourseId} onChange={(e) => pickLesson(e.target.value, '')}>
              <option value="">— choose a course —</option>
              {TRACKS.map((t) => (
                <optgroup key={t.id} label={`Track ${t.id} — ${t.title}`}>
                  {t.courses.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.title}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          <Field label="Lesson">
            <select className={inputCls} value={lessonTopic} disabled={!lessonCourse} onChange={(e) => pickLesson(lessonCourseId, e.target.value)}>
              <option value="">— choose a lesson —</option>
              {lessonCourse?.topics.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
        </div>
        {lessonCtx ? (
          <div className="mt-3 rounded-lg border p-3 text-sm">
            <p><strong>{lessonCtx.lesson}</strong> · {lessonCtx.courseTitle} (Track {lessonCtx.track})</p>
            <p className="mt-1 text-[var(--muted)]">
              Your progress: {lessonCtx.status} · confidence {lessonCtx.confidence}/5 · evidence done: {lessonCtx.evidenceDone.length ? lessonCtx.evidenceDone.join(', ') : 'none'} · missing: {lessonCtx.evidenceMissing.length ? lessonCtx.evidenceMissing.join(', ') : 'none'}
            </p>
            <p className="mt-1 text-[var(--muted)]">
              {lessonCtx.videoTitle
                ? <>Video: “{lessonCtx.videoTitle}” ({lessonCtx.videoChannel}) — <a href={lessonCtx.videoUrl} target="_blank" rel="noreferrer" className="text-[var(--accent)] hover:underline">watch on YouTube →</a></>
                : 'No verified video for this lesson yet (video-pending).'}
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Btn onClick={askAboutLesson}>Ask about this lesson</Btn>
              <Btn variant="outline" onClick={() => { setLessonCtx(null); setLessonCourseId(''); setLessonTopic('') }}>Clear lesson context</Btn>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">The lesson context above is attached to your next question too — clear it to ask a general question again.</p>
          </div>
        ) : null}
      </Card>

      <Card>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <span className="text-sm text-[var(--muted)]">Explain at level:</span>
          {(['beginner', 'intermediate', 'advanced'] as const).map((l) => (
            <button key={l} onClick={() => setLevel(l)} className={`rounded-lg border px-3 py-1.5 text-sm capitalize ${level === l ? 'bg-[var(--accent)] text-white' : ''}`}>{l}</button>
          ))}
          <span className="ml-auto flex gap-2">
            <Badge tone="blue">Weak topics: {context.weak.length || 'none recorded'}</Badge>
            <Badge>Revision due: {context.revDue}</Badge>
            {lessonCtx ? <Badge tone="green">Lesson: {lessonCtx.lesson}</Badge> : null}
          </span>
        </div>
        <div className="max-h-96 space-y-3 overflow-y-auto rounded-lg bg-[var(--surface-muted)] p-3">
          {messages.map((m, i) => (
            <div key={i} className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3 py-2 text-sm ${m.role === 'user' ? 'ml-auto bg-[var(--accent)] text-white' : 'bg-[var(--surface)]'}`}>
              {m.text}
              {m.role === 'assistant' ? (
                <span className="mt-1 block text-[11px] opacity-60">
                  {m.source === 'ai'
                    ? m.model?.startsWith('gemini') ? `Gemini answer · ${m.model}` : `AI answer · ${m.model ?? 'Edge Function'}`
                    : m.source === 'local' ? 'Local suggestion — not AI' : 'System'}
                </span>
              ) : null}
            </div>
          ))}
          {busy ? <p className="text-sm text-[var(--muted)]">Thinking…</p> : null}
        </div>
        <div className="mt-3 flex gap-2">
          <input className={inputCls} value={input} onChange={(e) => setInput(e.target.value)} placeholder={lessonCtx ? `Ask about “${lessonCtx.lesson}”…` : 'Ask about a topic, your weak areas, or a weekly plan…'} onKeyDown={(e) => { if (e.key === 'Enter') void send() }} />
          <Btn onClick={() => void send()}>Ask</Btn>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">Suggested: “what should I learn next?” · “what are my weak topics?” · “make a weekly plan” · “explain backpropagation” · “explain {courseById('F-19')?.title}”</p>
      </Card>
    </div>
  )
}
