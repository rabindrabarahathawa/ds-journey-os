import { useMemo, useState } from 'react'
import { ALL_COURSES, courseById } from '../data/curriculum'
import { questionsForCourse } from '../lib/exam'
import { useStore } from '../lib/store'
import type { Flashcard } from '../lib/types'
import { todayStr } from '../lib/utils'
import { Badge, Btn, Card, Crumb, EmptyState, Field, SectionTitle, inputCls } from '../components/ui'

/** Spaced-repetition ladder (days): Day 1, 3, 7, 14, 30, 60. */
export const INTERVALS = [1, 3, 7, 14, 30, 60] as const

type Grade = 'forgot' | 'hard' | 'good' | 'easy'
const GRADES: { key: Grade; label: string; hint: string }[] = [
  { key: 'forgot', label: 'Forgot', hint: 'again tomorrow' },
  { key: 'hard', label: 'Hard', hint: 'again tomorrow' },
  { key: 'good', label: 'Good', hint: 'next interval step' },
  { key: 'easy', label: 'Easy', hint: 'skip one step' },
]

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

function stepOf(card: Flashcard): number {
  if (typeof card.intervalIdx === 'number') return Math.min(5, Math.max(0, card.intervalIdx))
  return Math.min(5, Math.max(0, card.reviewCount))
}

/** Next review for a grade, from the card's current ladder step. */
function gradeOutcome(card: Flashcard, grade: Grade): { nextReview: string; intervalIdx: number; mistakes: number; confidence: number } {
  const step = stepOf(card)
  switch (grade) {
    case 'forgot':
      return { nextReview: addDays(todayStr(), 1), intervalIdx: 0, mistakes: card.mistakes + 1, confidence: 1 }
    case 'hard':
      return { nextReview: addDays(todayStr(), 1), intervalIdx: step, mistakes: card.mistakes + 1, confidence: Math.max(1, card.confidence - 1) }
    case 'good': {
      const next = Math.min(5, step + 1)
      return { nextReview: addDays(todayStr(), INTERVALS[next]), intervalIdx: next, mistakes: card.mistakes, confidence: card.confidence }
    }
    case 'easy': {
      const next = Math.min(5, step + 2)
      return { nextReview: addDays(todayStr(), INTERVALS[next]), intervalIdx: next, mistakes: card.mistakes, confidence: Math.min(5, card.confidence + 1) }
    }
  }
}

interface DeckCard {
  id: string
  question: string
  answer: string
  topic: string
  courseId?: string
  source: 'mine' | 'bank'
  storeCard?: Flashcard
}

export default function RevisionPage() {
  const s = useStore()
  const today = todayStr()
  const [q, setQ] = useState('')
  const [a, setA] = useState('')
  const [topic, setTopic] = useState('')
  const [bankCourseId, setBankCourseId] = useState('')
  const [session, setSession] = useState<DeckCard[] | null>(null)
  const [sessionIdx, setSessionIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [sessionGrades, setSessionGrades] = useState<Grade[]>([])

  // ---- Store cards ----
  const dueToday = s.flashcards.filter((f) => f.nextReview === today)
  const overdue = s.flashcards.filter((f) => f.nextReview < today)
  const upcoming = s.flashcards.filter((f) => f.nextReview > today).sort((x, y) => x.nextReview.localeCompare(y.nextReview))
  const weak = s.flashcards.filter((f) => f.mistakes >= 2 || f.confidence <= 2)
  const mastered = s.flashcards.filter((f) => f.reviewCount >= 5 && f.confidence >= 4 && f.mistakes === 0)
  const totalReviews = s.flashcards.reduce((n, f) => n + f.reviewCount, 0)
  const totalMistakes = s.flashcards.reduce((n, f) => n + f.mistakes, 0)

  // ---- Auto-generated cards from the question bank ----
  // Source lessons: ones with real progress records (started / in progress /
  // needs-revision) plus weak topics from real exam attempts. Nothing invented:
  // every card is an MCQ the bank generated for that real lesson.
  const bankLessonIds = useMemo(() => {
    const ids = new Set<string>()
    for (const p of Object.values(s.lessonProgress)) {
      if (p.status !== 'not-started') ids.add(`${p.courseId}|${p.lesson}`)
    }
    for (const att of s.quizAttempts) {
      for (const w of att.weakTopics) {
        // Weak topics are lesson names; match them to the attempt's course.
        if (att.courseId) ids.add(`${att.courseId}|${w}`)
      }
    }
    return ids
  }, [s.lessonProgress, s.quizAttempts])

  const bankCards: DeckCard[] = useMemo(() => {
    const out: DeckCard[] = []
    const mine = new Set(s.flashcards.map((f) => `${f.courseId ?? ''}|${f.topic}`))
    for (const lessonId of bankLessonIds) {
      const [courseId, ...rest] = lessonId.split('|')
      const lesson = rest.join('|')
      const course = courseById(courseId)
      if (!course || !course.topics.includes(lesson)) continue
      for (const mcq of questionsForCourse(courseId).filter((qq) => qq.lessonId === lessonId && qq.type === 'mcq')) {
        // Skip a bank card if the user already has their own card on this topic.
        if (mine.has(`${courseId}|${lesson}`)) continue
        out.push({
          id: `qb|${mcq.id}`,
          question: mcq.question,
          answer: `${mcq.answer}${mcq.options ? `\n\nOptions were: ${mcq.options.join('  ·  ')}` : ''}\n\n${mcq.explanation}`,
          topic: lesson,
          courseId,
          source: 'bank',
        })
      }
    }
    return out
  }, [bankLessonIds, s.flashcards])

  const pickedCourseBank: DeckCard[] = useMemo(() => {
    if (!bankCourseId) return []
    const course = courseById(bankCourseId)
    if (!course) return []
    const mine = new Set(s.flashcards.map((f) => `${f.courseId ?? ''}|${f.topic}`))
    return questionsForCourse(bankCourseId)
      .filter((qq) => qq.type === 'mcq' && !mine.has(`${bankCourseId}|${qq.lessonId.split('|').slice(1).join('|')}`))
      .map((mcq) => ({
        id: `qb|${mcq.id}`,
        question: mcq.question,
        answer: `${mcq.answer}${mcq.options ? `\n\nOptions were: ${mcq.options.join('  ·  ')}` : ''}\n\n${mcq.explanation}`,
        topic: mcq.lessonId.split('|').slice(1).join('|'),
        courseId: bankCourseId,
        source: 'bank' as const,
      }))
  }, [bankCourseId, s.flashcards])

  // ---- Queue: overdue + due store cards first, then bank cards (new) ----
  const storeQueue: DeckCard[] = useMemo(
    () => [...overdue, ...dueToday]
      .sort((x, y) => y.mistakes - x.mistakes || x.nextReview.localeCompare(y.nextReview))
      .map((f) => ({ id: f.id, question: f.question, answer: f.answer, topic: f.topic, courseId: f.courseId, source: 'mine' as const, storeCard: f })),
    [overdue, dueToday],
  )
  const queue: DeckCard[] = useMemo(() => [...storeQueue, ...bankCards.slice(0, 20)], [storeQueue, bankCards])

  // ---- Upcoming schedule (next 14 days, from real nextReview dates) ----
  const schedule = useMemo(() => {
    const rows: { date: string; count: number; topics: string[] }[] = []
    for (let i = 1; i <= 14; i++) {
      const d = addDays(today, i)
      const cards = s.flashcards.filter((f) => f.nextReview === d)
      if (cards.length) rows.push({ date: d, count: cards.length, topics: cards.slice(0, 3).map((c) => c.topic) })
    }
    return rows
  }, [s.flashcards, today])

  const startSession = (deck: DeckCard[]) => {
    if (!deck.length) return
    setSession(deck); setSessionIdx(0); setFlipped(false); setSessionGrades([])
  }

  const gradeCurrent = (grade: Grade) => {
    if (!session) return
    const card = session[sessionIdx]
    if (!card) return
    if (card.source === 'mine' && card.storeCard) {
      const out = gradeOutcome(card.storeCard, grade)
      s.updateFlashcard(card.id, {
        reviewCount: card.storeCard.reviewCount + 1,
        mistakes: out.mistakes, confidence: out.confidence,
        nextReview: out.nextReview, intervalIdx: out.intervalIdx,
      })
    } else {
      // Bank card: first review turns it into a real stored flashcard.
      const stub: Flashcard = {
        id: card.id, question: card.question, answer: card.answer, topic: card.topic,
        courseId: card.courseId, difficulty: 2, confidence: 1,
        nextReview: today, reviewCount: 0, mistakes: 0, intervalIdx: 0,
      }
      const out = gradeOutcome(stub, grade)
      s.addFlashcard({
        question: card.question, answer: card.answer, topic: card.topic,
        courseId: card.courseId, difficulty: 2, confidence: out.confidence,
        nextReview: out.nextReview, reviewCount: 1, mistakes: out.mistakes, intervalIdx: out.intervalIdx,
      })
    }
    setSessionGrades((g) => [...g, grade])
    setFlipped(false)
    setSessionIdx((i) => i + 1)
  }

  const sessionDone = session !== null && sessionIdx >= session.length
  const current = session && !sessionDone ? session[sessionIdx] : null

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Revision Center' }]} />
      <SectionTitle
        title="Revision Center — spaced repetition"
        sub="Intervals: Day 1, 3, 7, 14, 30, 60. Forgot / Hard → tomorrow · Good → next step · Easy → skip one step. Your own flashcards plus auto-generated cards from the question bank (MCQ → flashcard) for lessons you have actually started."
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Card><p className="text-xs text-[var(--muted)]">Due today</p><p className="text-2xl font-semibold">{dueToday.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Overdue</p><p className="text-2xl font-semibold text-red-600">{overdue.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Total reviews done</p><p className="text-2xl font-semibold">{totalReviews}</p><p className="text-xs text-[var(--muted)]">{totalMistakes} mistakes recorded</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Upcoming (14 days)</p><p className="text-2xl font-semibold">{upcoming.length}</p></Card>
        <Card><p className="text-xs text-[var(--muted)]">Mastered cards</p><p className="text-2xl font-semibold text-emerald-600">{mastered.length}</p><p className="text-xs text-[var(--muted)]">5+ reviews, confidence 4+, 0 mistakes</p></Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---- Review session ---- */}
        <Card>
          <SectionTitle
            title="Review session"
            sub={session ? `Card ${Math.min(sessionIdx + 1, session.length)} of ${session.length}` : `${queue.length} card${queue.length === 1 ? '' : 's'} in today's queue (${storeQueue.length} yours, ${Math.min(bankCards.length, 20)} from the question bank${bankCards.length > 20 ? ` — first 20 of ${bankCards.length}` : ''}).`}
            right={!session || sessionDone ? <Btn onClick={() => startSession(queue)} className={queue.length ? '' : 'opacity-50'}>Start session</Btn> : null}
          />
          {sessionDone ? (
            <div>
              <p className="text-lg font-semibold">Session complete — {sessionGrades.length} card{sessionGrades.length === 1 ? '' : 's'} reviewed.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {GRADES.map((g) => {
                  const n = sessionGrades.filter((x) => x === g.key).length
                  return <Badge key={g.key} tone={g.key === 'forgot' ? 'red' : g.key === 'hard' ? 'amber' : g.key === 'easy' ? 'green' : 'blue'}>{g.label}: {n}</Badge>
                })}
              </div>
              <p className="mt-3 text-sm text-[var(--muted)]">Graded cards moved to their next review date on the Day 1/3/7/14/30/60 ladder. Bank cards you graded are now saved as your own flashcards.</p>
              <div className="mt-3 flex gap-2">
                <Btn onClick={() => { setSession(null); setSessionGrades([]) }}>Back to queue</Btn>
                {queue.length > 0 ? <Btn variant="outline" onClick={() => startSession(queue)}>Review again</Btn> : null}
              </div>
            </div>
          ) : current ? (
            <div>
              <p className="text-xs text-[var(--muted)]">
                {current.topic}{current.courseId ? ` · ${current.courseId}` : ''} · {current.source === 'bank' ? 'from question bank' : `reviewed ${current.storeCard?.reviewCount ?? 0}× · ${current.storeCard?.mistakes ?? 0} mistakes · step ${stepOf(current.storeCard ?? { reviewCount: 0, intervalIdx: 0 } as Flashcard) + 1}/6`}
              </p>
              <div className="mt-3 min-h-24 rounded-lg border bg-[var(--surface-muted)] p-4">
                <p className="text-lg font-semibold">{current.question}</p>
                {flipped ? <p className="mt-3 whitespace-pre-line text-sm">{current.answer}</p> : null}
              </div>
              {!flipped ? (
                <div className="mt-3"><Btn onClick={() => setFlipped(true)}>Flip card — reveal answer</Btn></div>
              ) : (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-medium text-[var(--muted)]">How well did you remember it?</p>
                  <div className="flex flex-wrap gap-2">
                    {GRADES.map((g) => (
                      <button key={g.key} onClick={() => gradeCurrent(g.key)} title={g.hint} className="rounded-lg border px-3 py-2 text-sm hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]">
                        <span className="block font-medium capitalize">{g.label}</span>
                        <span className="block text-[11px] text-[var(--muted)]">{g.hint}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="mt-3 text-xs text-[var(--muted)]">{(session?.length ?? 0) - sessionIdx - 1} more card{(session?.length ?? 0) - sessionIdx - 1 === 1 ? '' : 's'} after this one.</p>
              <button className="mt-1 text-xs text-[var(--muted)] underline" onClick={() => { setSession(null); setSessionGrades([]) }}>End session</button>
            </div>
          ) : (
            <EmptyState
              title={queue.length === 0 ? 'Queue clear' : 'Ready when you are'}
              body={queue.length === 0
                ? 'No cards due today and no question-bank cards for lessons you have started yet. Start a lesson (or take a quiz) and its MCQs will appear here as flashcards — or generate cards from a course below.'
                : 'Start the session to flip through due cards and grade each one. Grading moves the card to its next review date.'}
              action={queue.length > 0 ? <Btn onClick={() => startSession(queue)}>Start session ({queue.length})</Btn> : undefined}
            />
          )}
          {weak.length > 0 ? (
            <div className="mt-4 border-t pt-3">
              <p className="mb-2 text-sm font-medium">Weak topics (most mistakes / low confidence)</p>
              <div className="flex flex-wrap gap-1">{weak.map((f) => <Badge key={f.id} tone="red">{f.topic} · {f.mistakes}✗</Badge>)}</div>
            </div>
          ) : null}
        </Card>

        {/* ---- Add + manage + schedule ---- */}
        <Card>
          <SectionTitle title="Add flashcard" />
          <div className="space-y-2">
            <Field label="Question"><input className={inputCls} value={q} onChange={(e) => setQ(e.target.value)} /></Field>
            <Field label="Answer"><textarea className={inputCls} rows={3} value={a} onChange={(e) => setA(e.target.value)} /></Field>
            <Field label="Topic"><input className={inputCls} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. Bayes theorem" /></Field>
            <Btn onClick={() => { if (!q.trim() || !a.trim()) return; s.addFlashcard({ question: q.trim(), answer: a.trim(), topic: topic.trim() || 'General', difficulty: 2, confidence: 1, nextReview: today, reviewCount: 0, mistakes: 0, intervalIdx: 0 }); setQ(''); setA(''); setTopic('') }}>Add card (due today)</Btn>
          </div>

          <div className="mt-4 border-t pt-3">
            <p className="mb-2 text-sm font-medium">Generate cards from a course's question bank</p>
            <div className="flex gap-2">
              <select className={inputCls} value={bankCourseId} onChange={(e) => setBankCourseId(e.target.value)}>
                <option value="">Pick a course…</option>
                {ALL_COURSES.map((c) => <option key={c.id} value={c.id}>{c.id} — {c.title}</option>)}
              </select>
              <Btn variant="outline" onClick={() => startSession(pickedCourseBank)} className={pickedCourseBank.length ? '' : 'opacity-50'}>
                Review ({pickedCourseBank.length})
              </Btn>
            </div>
            <p className="mt-1 text-xs text-[var(--muted)]">
              {bankCourseId
                ? `${pickedCourseBank.length} MCQ flashcard${pickedCourseBank.length === 1 ? '' : 's'} from ${courseById(bankCourseId)?.title ?? bankCourseId} (topics you already have cards for are skipped). Grading one saves it as your own card.`
                : 'Every MCQ in the bank becomes a flashcard: question on the front, correct answer + explanation on the back.'}
            </p>
          </div>

          <div className="mt-4 border-t pt-3">
            <p className="mb-2 text-sm font-medium">Upcoming schedule — next 14 days</p>
            {schedule.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">Nothing scheduled in the next 14 days. Grade a card and it will appear here on its next review date.</p>
            ) : (
              <ul className="space-y-1">
                {schedule.map((row) => (
                  <li key={row.date} className="flex items-center justify-between gap-2 rounded border px-2 py-1.5 text-sm">
                    <span>{row.date}</span>
                    <span className="text-[var(--muted)]">{row.count} card{row.count === 1 ? '' : 's'} · {row.topics.join(', ')}{row.count > 3 ? '…' : ''}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="mt-4 border-t pt-3">
            <p className="mb-2 text-sm font-medium">All your cards ({s.flashcards.length})</p>
            {s.flashcards.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">No flashcards yet — the app ships with 4 starter cards on first run; add your own above or generate from the question bank.</p>
            ) : (
              <ul className="max-h-64 space-y-1 overflow-y-auto">
                {s.flashcards.map((f) => (
                  <li key={f.id} className="flex items-center justify-between gap-2 rounded border px-2 py-1.5 text-sm">
                    <span className="truncate">{f.question}</span>
                    <span className="flex shrink-0 items-center gap-2 text-xs text-[var(--muted)]">next {f.nextReview} · {f.reviewCount}× <button className="text-red-600 hover:underline" onClick={() => s.deleteFlashcard(f.id)}>Delete</button></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  )
}
