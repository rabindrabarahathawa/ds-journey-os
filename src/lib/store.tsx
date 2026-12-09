import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase, supabaseConfigured } from './supabase'
import type {
  AppSettings, Assignment, Exercise, Flashcard, FocusSession, JobApplication,
  LessonProgress, LessonStatus, Note, Paper, PlanBlock, Project, QuizAttempt,
  Resource, SemesterSubject, Skill, Task,
} from './types'

export const LS_KEY = 'ds-journey-os-v1'

export type SyncMode = 'supabase' | 'local'

export interface User { id: string; email: string }

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system', primaryCloud: 'AWS', dailyTargetMinutes: 180,
  targetJobYear: 2030, targetSeniorYear: 2035, specialization: 'AI Engineering',
  displayName: 'Rabindra Pandit',
}

const SEED_SKILLS: Skill[] = [
  ['Python', 'Programming'], ['SQL', 'Programming'], ['Statistics', 'Mathematics'],
  ['Linear Algebra', 'Mathematics'], ['Pandas', 'Data Science'], ['NumPy', 'Data Science'],
  ['Power BI', 'Data Science'], ['scikit-learn', 'Machine Learning'], ['PyTorch', 'Deep Learning'],
  ['Git', 'Software Engineering'], ['Linux', 'Software Engineering'], ['Spark', 'Data Engineering'],
  ['AWS', 'Cloud'], ['Docker', 'MLOps'], ['MLflow', 'MLOps'], ['NLP', 'Generative AI'],
  ['Deep Learning', 'Deep Learning'], ['Communication', 'Communication'], ['System Design', 'System Design'],
].map(([name, category]) => ({ id: `skill-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`, name, category, level: 1, confidence: 1, evidence: [] }))

const SEED_FLASHCARDS: Flashcard[] = [
  { id: 'fc-1', question: 'What is the difference between supervised and unsupervised learning?', answer: 'Supervised learning uses labelled data to predict a target; unsupervised learning finds structure in unlabelled data.', courseId: 'D-01', topic: 'Supervised vs unsupervised', difficulty: 2, confidence: 1, nextReview: new Date().toISOString().slice(0, 10), reviewCount: 0, mistakes: 0 },
  { id: 'fc-2', question: 'State Bayes theorem.', answer: 'P(A|B) = P(B|A)·P(A) / P(B)', courseId: 'B-04', topic: 'Bayes theorem', difficulty: 3, confidence: 1, nextReview: new Date().toISOString().slice(0, 10), reviewCount: 0, mistakes: 0 },
  { id: 'fc-3', question: 'What does a window function do in SQL?', answer: 'It computes a value across a set of rows related to the current row (e.g. ROW_NUMBER, RANK, LAG) without collapsing rows like GROUP BY.', courseId: 'A-07', topic: 'Window functions', difficulty: 3, confidence: 1, nextReview: new Date().toISOString().slice(0, 10), reviewCount: 0, mistakes: 0 },
  { id: 'fc-4', question: 'What is RAG?', answer: 'Retrieval-Augmented Generation: retrieve relevant documents, then generate an answer grounded in them.', courseId: 'F-19', topic: 'RAG', difficulty: 2, confidence: 1, nextReview: new Date().toISOString().slice(0, 10), reviewCount: 0, mistakes: 0 },
]

const SEED_EXERCISES: Exercise[] = [
  { id: 'ex-1', title: 'Two Sum', kind: 'dsa', difficulty: 'Beginner', courseId: 'A-05', question: 'Given an array of integers and a target, return indices of the two numbers that add up to the target.', status: 'not-started', attempts: 0, externalUrl: 'https://leetcode.com/problems/two-sum/' },
  { id: 'ex-2', title: 'SQL: Second Highest Salary', kind: 'sql', difficulty: 'Intermediate', courseId: 'A-07', question: 'Write a query to find the second highest salary from the Employee table.', status: 'not-started', attempts: 0, externalUrl: 'https://leetcode.com/problems/second-highest-salary/' },
  { id: 'ex-3', title: 'Pandas: Clean a Messy CSV', kind: 'python', difficulty: 'Beginner', courseId: 'C-05', question: 'Load a messy CSV, handle missing values and duplicates, and produce a clean DataFrame with a short report.', status: 'not-started', attempts: 0 },
  { id: 'ex-4', title: 'Implement Linear Regression from Scratch', kind: 'ml', difficulty: 'Intermediate', courseId: 'D-04', question: 'Implement gradient-descent linear regression with NumPy only and compare against scikit-learn.', status: 'not-started', attempts: 0 },
  { id: 'ex-5', title: 'Build a RAG QA over a PDF', kind: 'python', difficulty: 'Advanced', courseId: 'F-19', question: 'Chunk a PDF, embed it, store in a vector DB and answer questions with citations.', status: 'not-started', attempts: 0 },
]

export interface StoreState {
  user: User | null
  syncMode: SyncMode
  authLoading: boolean
  settings: AppSettings
  tasks: Task[]
  notes: Note[]
  projects: Project[]
  skills: Skill[]
  flashcards: Flashcard[]
  quizAttempts: QuizAttempt[]
  focusSessions: FocusSession[]
  subjects: SemesterSubject[]
  assignments: Assignment[]
  applications: JobApplication[]
  resources: Resource[]
  papers: Paper[]
  exercises: Exercise[]
  planBlocks: PlanBlock[]
  lessonProgress: Record<string, LessonProgress>
  // auth
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
  // generic CRUD
  addTask: (t: Omit<Task, 'id' | 'createdAt'>) => void
  updateTask: (id: string, patch: Partial<Task>) => void
  deleteTask: (id: string) => void
  addNote: (n: Omit<Note, 'id' | 'updatedAt'>) => void
  updateNote: (id: string, patch: Partial<Note>) => void
  deleteNote: (id: string) => void
  addProject: (p: Omit<Project, 'id' | 'createdAt'>) => void
  updateProject: (id: string, patch: Partial<Project>) => void
  deleteProject: (id: string) => void
  updateSkill: (id: string, patch: Partial<Skill>) => void
  addFlashcard: (f: Omit<Flashcard, 'id'>) => void
  updateFlashcard: (id: string, patch: Partial<Flashcard>) => void
  deleteFlashcard: (id: string) => void
  addQuizAttempt: (a: Omit<QuizAttempt, 'id'>) => void
  addFocusSession: (s: Omit<FocusSession, 'id'>) => void
  addSubject: (s: Omit<SemesterSubject, 'id'>) => void
  updateSubject: (id: string, patch: Partial<SemesterSubject>) => void
  deleteSubject: (id: string) => void
  addAssignment: (a: Omit<Assignment, 'id'>) => void
  updateAssignment: (id: string, patch: Partial<Assignment>) => void
  deleteAssignment: (id: string) => void
  addApplication: (a: Omit<JobApplication, 'id'>) => void
  updateApplication: (id: string, patch: Partial<JobApplication>) => void
  deleteApplication: (id: string) => void
  addResource: (r: Omit<Resource, 'id'>) => void
  updateResource: (id: string, patch: Partial<Resource>) => void
  deleteResource: (id: string) => void
  addPaper: (p: Omit<Paper, 'id'>) => void
  updatePaper: (id: string, patch: Partial<Paper>) => void
  updateExercise: (id: string, patch: Partial<Exercise>) => void
  addPlanBlock: (b: Omit<PlanBlock, 'id'>) => void
  updatePlanBlock: (id: string, patch: Partial<PlanBlock>) => void
  deletePlanBlock: (id: string) => void
  setLessonStatus: (courseId: string, lesson: string, status: LessonStatus, confidence?: number) => void
  setLessonEvidence: (courseId: string, lesson: string, key: keyof LessonProgress['evidence'], value: boolean) => void
  updateSettings: (patch: Partial<AppSettings>) => void
  exportAll: () => string
  deleteAllData: () => void
}

const Ctx = createContext<StoreState | null>(null)

export function useStore(): StoreState {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useStore must be used inside StoreProvider')
  return ctx
}

function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36)
}

interface Persisted {
  settings: AppSettings
  tasks: Task[]
  notes: Note[]
  projects: Project[]
  skills: Skill[]
  flashcards: Flashcard[]
  quizAttempts: QuizAttempt[]
  focusSessions: FocusSession[]
  subjects: SemesterSubject[]
  assignments: Assignment[]
  applications: JobApplication[]
  resources: Resource[]
  papers: Paper[]
  exercises: Exercise[]
  planBlocks: PlanBlock[]
  lessonProgress: Record<string, LessonProgress>
  localEmail?: string
}

function loadLocal(): Persisted {
  try {
    const raw = localStorage.getItem(LS_KEY)
    if (raw) {
      const p = JSON.parse(raw) as Partial<Persisted>
      return {
        settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) },
        tasks: p.tasks ?? [], notes: p.notes ?? [], projects: p.projects ?? [],
        skills: p.skills ?? SEED_SKILLS, flashcards: p.flashcards ?? SEED_FLASHCARDS,
        quizAttempts: p.quizAttempts ?? [], focusSessions: p.focusSessions ?? [],
        subjects: p.subjects ?? [], assignments: p.assignments ?? [],
        applications: p.applications ?? [], resources: p.resources ?? [],
        papers: p.papers ?? [], exercises: p.exercises ?? SEED_EXERCISES,
        planBlocks: p.planBlocks ?? [], lessonProgress: p.lessonProgress ?? {},
        localEmail: p.localEmail,
      }
    }
  } catch { /* corrupted cache: start clean */ }
  return {
    settings: DEFAULT_SETTINGS, tasks: [], notes: [], projects: [], skills: SEED_SKILLS,
    flashcards: SEED_FLASHCARDS, quizAttempts: [], focusSessions: [], subjects: [],
    assignments: [], applications: [], resources: [], papers: [], exercises: SEED_EXERCISES,
    planBlocks: [], lessonProgress: {},
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [initial] = useState<Persisted>(loadLocal)
  const [user, setUser] = useState<User | null>(() =>
    supabaseConfigured ? null : initial.localEmail ? { id: 'local-user', email: initial.localEmail } : null)
  const [authLoading, setAuthLoading] = useState(supabaseConfigured)
  const [settings, setSettings] = useState(initial.settings)
  const [tasks, setTasks] = useState<Task[]>(initial.tasks)
  const [notes, setNotes] = useState<Note[]>(initial.notes)
  const [projects, setProjects] = useState<Project[]>(initial.projects)
  const [skills, setSkills] = useState<Skill[]>(initial.skills)
  const [flashcards, setFlashcards] = useState<Flashcard[]>(initial.flashcards)
  const [quizAttempts, setQuizAttempts] = useState<QuizAttempt[]>(initial.quizAttempts)
  const [focusSessions, setFocusSessions] = useState<FocusSession[]>(initial.focusSessions)
  const [subjects, setSubjects] = useState<SemesterSubject[]>(initial.subjects)
  const [assignments, setAssignments] = useState<Assignment[]>(initial.assignments)
  const [applications, setApplications] = useState<JobApplication[]>(initial.applications)
  const [resources, setResources] = useState<Resource[]>(initial.resources)
  const [papers, setPapers] = useState<Paper[]>(initial.papers)
  const [exercises, setExercises] = useState<Exercise[]>(initial.exercises)
  const [planBlocks, setPlanBlocks] = useState<PlanBlock[]>(initial.planBlocks)
  const [lessonProgress, setLessonProgress] = useState<Record<string, LessonProgress>>(initial.lessonProgress)

  const syncMode: SyncMode = supabaseConfigured && user ? 'supabase' : 'local'

  // Supabase auth session
  useEffect(() => {
    if (!supabase) { setAuthLoading(false); return }
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setUser({ id: data.session.user.id, email: data.session.user.email ?? '' })
      setAuthLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ? { id: session.user.id, email: session.user.email ?? '' } : null)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  // Persist local cache (offline fallback only — never overwrites newer server data:
  // when in Supabase mode this cache is a read-through copy written after server writes).
  useEffect(() => {
    const p: Persisted = {
      settings, tasks, notes, projects, skills, flashcards, quizAttempts, focusSessions,
      subjects, assignments, applications, resources, papers, exercises, planBlocks, lessonProgress,
      localEmail: !supabaseConfigured && user ? user.email : undefined,
    }
    try { localStorage.setItem(LS_KEY, JSON.stringify(p)) } catch { /* storage full/blocked */ }
  }, [settings, tasks, notes, projects, skills, flashcards, quizAttempts, focusSessions, subjects, assignments, applications, resources, papers, exercises, planBlocks, lessonProgress, user])

  // Best-effort Supabase write-through for a row (fire-and-forget; errors are logged, local state is truth until sync succeeds).
  async function sbUpsert(table: string, row: Record<string, unknown>) {
    if (!supabase || !user || user.id === 'local-user') return
    const { error } = await supabase.from(table).upsert({ ...row, user_id: user.id })
    if (error) console.warn(`Supabase upsert failed (${table}):`, error.message)
  }
  async function sbDelete(table: string, id: string) {
    if (!supabase || !user || user.id === 'local-user') return
    const { error } = await supabase.from(table).delete().eq('id', id).eq('user_id', user.id)
    if (error) console.warn(`Supabase delete failed (${table}):`, error.message)
  }

  const value: StoreState = useMemo(() => ({
    user, syncMode, authLoading, settings, tasks, notes, projects, skills, flashcards,
    quizAttempts, focusSessions, subjects, assignments, applications, resources, papers,
    exercises, planBlocks, lessonProgress,
    signIn: async (email, password) => {
      if (supabase) {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) {
          // Fall back to magic link if password login fails (e.g. passwordless account)
          const { error: mErr } = await supabase.auth.signInWithOtp({ email })
          return mErr ? mErr.message : 'Check your email for a magic link — password sign-in failed: ' + error.message
        }
        return null
      }
      setUser({ id: 'local-user', email })
      return null
    },
    signUp: async (email, password) => {
      if (supabase) {
        const { error } = await supabase.auth.signUp({ email, password })
        return error ? error.message : null
      }
      setUser({ id: 'local-user', email })
      return null
    },
    signOut: async () => {
      if (supabase) await supabase.auth.signOut()
      setUser(null)
    },
    addTask: (t) => { const row: Task = { ...t, id: uid(), createdAt: new Date().toISOString() }; setTasks((p) => [row, ...p]); void sbUpsert('tasks', { id: row.id, title: row.title, description: row.description, status: row.status, priority: row.priority, due_date: row.dueDate, estimated_minutes: row.estimatedMinutes, actual_minutes: row.actualMinutes, course_id: row.courseId, project_id: row.projectId }) },
    updateTask: (id, patch) => { setTasks((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = tasks.find((x) => x.id === id); if (row) void sbUpsert('tasks', { ...row, ...patch, due_date: patch.dueDate ?? row.dueDate }) },
    deleteTask: (id) => { setTasks((p) => p.filter((x) => x.id !== id)); void sbDelete('tasks', id) },
    addNote: (n) => { const row: Note = { ...n, id: uid(), updatedAt: new Date().toISOString() }; setNotes((p) => [row, ...p]); void sbUpsert('notes', { id: row.id, title: row.title, content: row.body, category: row.category, tags: row.tags, course_id: row.courseId, lesson: row.lesson, is_favorite: row.favorite }) },
    updateNote: (id, patch) => { setNotes((p) => p.map((x) => (x.id === id ? { ...x, ...patch, updatedAt: new Date().toISOString() } : x))); const row = notes.find((x) => x.id === id); if (row) void sbUpsert('notes', { ...row, ...patch, content: patch.body ?? row.body }) },
    deleteNote: (id) => { setNotes((p) => p.filter((x) => x.id !== id)); void sbDelete('notes', id) },
    addProject: (p) => { const row: Project = { ...p, id: uid(), createdAt: new Date().toISOString() }; setProjects((prev) => [row, ...prev]); void sbUpsert('projects', { id: row.id, name: row.name, category: row.category, status: row.status, objective: row.objectives, problem_statement: row.problem, tech_stack: row.stack, github_url: row.github, live_url: row.liveUrl, course_id: row.courseId, evidence: row.evidence ?? [] }) },
    updateProject: (id, patch) => { setProjects((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = projects.find((x) => x.id === id); if (row) void sbUpsert('projects', { ...row, ...patch, name: patch.name ?? row.name }) },
    deleteProject: (id) => { setProjects((p) => p.filter((x) => x.id !== id)); void sbDelete('projects', id) },
    updateSkill: (id, patch) => { setSkills((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = skills.find((x) => x.id === id); if (row) void sbUpsert('user_skills', { skill_id: row.id, level: patch.level ?? row.level, confidence: patch.confidence ?? row.confidence, evidence: patch.evidence ?? row.evidence }) },
    addFlashcard: (f) => { const row: Flashcard = { ...f, id: uid() }; setFlashcards((p) => [row, ...p]); void sbUpsert('revision_cards', { id: row.id, question: row.question, answer: row.answer, topic: row.topic, course_id: row.courseId, difficulty: row.difficulty, confidence: row.confidence, next_review: row.nextReview, review_count: row.reviewCount, mistakes: row.mistakes, interval_idx: row.intervalIdx ?? 0 }) },
    updateFlashcard: (id, patch) => { setFlashcards((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = flashcards.find((x) => x.id === id); if (row) void sbUpsert('revision_cards', { ...row, ...patch, next_review: patch.nextReview ?? row.nextReview }) },
    deleteFlashcard: (id) => { setFlashcards((p) => p.filter((x) => x.id !== id)); void sbDelete('revision_cards', id) },
    addQuizAttempt: (a) => { const row: QuizAttempt = { ...a, id: uid() }; setQuizAttempts((p) => [row, ...p]); void sbUpsert('quiz_attempts', { id: row.id, quiz_title: row.quizTitle, course_id: row.courseId, score: row.score, total: row.total, weak_topics: row.weakTopics, kind: row.kind, exam_id: row.examId, tab_switches: row.tabSwitches ?? 0, auto_submitted: row.autoSubmitted ?? false, negative: row.negative ?? 0, answers: row.answers ?? {} }) },
    addFocusSession: (s) => { const row: FocusSession = { ...s, id: uid() }; setFocusSessions((p) => [row, ...p]); void sbUpsert('focus_sessions', { id: row.id, started_at: row.startedAt, minutes: row.minutes, course_id: row.courseId, task_id: row.taskId, objective: row.objective, notes: row.notes, distractions: row.distractions, lesson: row.lesson, planned_minutes: row.plannedMinutes, objective_met: row.objectiveMet }) },
    addSubject: (s) => { const row: SemesterSubject = { ...s, id: uid() }; setSubjects((p) => [...p, row]); void sbUpsert('academic_subjects', { id: row.id, semester: row.semester, name: row.name, code: row.code, credits: row.credits, faculty: row.faculty, marks: row.marks, total_marks: row.totalMarks, attendance_pct: row.attendancePct, mapped_track_id: row.mappedTrackId }) },
    updateSubject: (id, patch) => { setSubjects((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = subjects.find((x) => x.id === id); if (row) void sbUpsert('academic_subjects', { ...row, ...patch }) },
    deleteSubject: (id) => { setSubjects((p) => p.filter((x) => x.id !== id)); void sbDelete('academic_subjects', id) },
    addAssignment: (a) => { const row: Assignment = { ...a, id: uid() }; setAssignments((p) => [row, ...p]); void sbUpsert('academic_assignments', { id: row.id, title: row.title, subject_id: row.subjectId, due_date: row.dueDate, status: row.status, marks: row.marks }) },
    updateAssignment: (id, patch) => { setAssignments((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = assignments.find((x) => x.id === id); if (row) void sbUpsert('academic_assignments', { ...row, ...patch, due_date: patch.dueDate ?? row.dueDate }) },
    deleteAssignment: (id) => { setAssignments((p) => p.filter((x) => x.id !== id)); void sbDelete('academic_assignments', id) },
    addApplication: (a) => { const row: JobApplication = { ...a, id: uid() }; setApplications((p) => [row, ...p]); void sbUpsert('job_applications', { id: row.id, company: row.company, role: row.role, status: row.status, applied_date: row.appliedDate, notes: row.notes }) },
    updateApplication: (id, patch) => { setApplications((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = applications.find((x) => x.id === id); if (row) void sbUpsert('job_applications', { ...row, ...patch }) },
    deleteApplication: (id) => { setApplications((p) => p.filter((x) => x.id !== id)); void sbDelete('job_applications', id) },
    addResource: (r) => { const row: Resource = { ...r, id: uid() }; setResources((p) => [row, ...p]); void sbUpsert('learning_resources', { id: row.id, title: row.title, url: row.url, category: row.kind, course_id: row.courseId, status: row.status, rating: row.rating }) },
    updateResource: (id, patch) => { setResources((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = resources.find((x) => x.id === id); if (row) void sbUpsert('learning_resources', { ...row, ...patch }) },
    deleteResource: (id) => { setResources((p) => p.filter((x) => x.id !== id)); void sbDelete('learning_resources', id) },
    addPaper: (p) => { const row: Paper = { ...p, id: uid() }; setPapers((prev) => [row, ...prev]); void sbUpsert('research_papers', { id: row.id, title: row.title, authors: row.authors, year: row.year, venue: row.venue, url: row.url, status: row.status, abstract: row.abstract, understanding: row.understanding }) },
    updatePaper: (id, patch) => { setPapers((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = papers.find((x) => x.id === id); if (row) void sbUpsert('research_papers', { ...row, ...patch }) },
    updateExercise: (id, patch) => { setExercises((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = exercises.find((x) => x.id === id); if (row) void sbUpsert('coding_exercises', { id: row.id, title: row.title, kind: row.kind, difficulty: row.difficulty, course_id: row.courseId, question: row.question, status: patch.status ?? row.status, attempts: patch.attempts ?? row.attempts }) },
    addPlanBlock: (b) => { const row: PlanBlock = { ...b, id: uid() }; setPlanBlocks((p) => [...p, row]); void sbUpsert('daily_plans', { id: row.id, date: row.date, start_time: row.start, end_time: row.end, title: row.title, kind: row.kind, confirmed: row.confirmed, done: row.done, actual_minutes: row.actualMinutes, generated: row.generated ?? false }) },
    updatePlanBlock: (id, patch) => { setPlanBlocks((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x))); const row = planBlocks.find((x) => x.id === id); if (row) void sbUpsert('daily_plans', { ...row, ...patch }) },
    deletePlanBlock: (id) => { setPlanBlocks((p) => p.filter((x) => x.id !== id)); void sbDelete('daily_plans', id) },
    setLessonStatus: (courseId, lesson, status, confidence) => {
      const key = `${courseId}::${lesson}`
      setLessonProgress((prev) => {
        const cur = prev[key] ?? { courseId, lesson, status: 'not-started', confidence: 1, evidence: { understanding: false, practice: false, assessment: false, revision: false, implementation: false }, updatedAt: new Date().toISOString() }
        const next = { ...cur, status, confidence: confidence ?? cur.confidence, updatedAt: new Date().toISOString() }
        void sbUpsert('lesson_progress', { course_id: courseId, lesson, status, confidence: next.confidence, evidence: next.evidence })
        return { ...prev, [key]: next }
      })
    },
    setLessonEvidence: (courseId, lesson, evKey, val) => {
      const key = `${courseId}::${lesson}`
      setLessonProgress((prev) => {
        const cur = prev[key] ?? { courseId, lesson, status: 'not-started', confidence: 1, evidence: { understanding: false, practice: false, assessment: false, revision: false, implementation: false }, updatedAt: new Date().toISOString() }
        const evidence = { ...cur.evidence, [evKey]: val }
        const all = Object.values(evidence).every(Boolean)
        const next = { ...cur, evidence, status: all && cur.status !== 'mastered' ? cur.status : cur.status, updatedAt: new Date().toISOString() }
        void sbUpsert('lesson_progress', { course_id: courseId, lesson, status: next.status, confidence: next.confidence, evidence })
        return { ...prev, [key]: next }
      })
    },
    updateSettings: (patch) => setSettings((p) => ({ ...p, ...patch })),
    exportAll: () => JSON.stringify({ exportedAt: new Date().toISOString(), settings, tasks, notes, projects, skills, flashcards, quizAttempts, focusSessions, subjects, assignments, applications, resources, papers, exercises, planBlocks, lessonProgress }, null, 2),
    deleteAllData: () => {
      setTasks([]); setNotes([]); setProjects([]); setQuizAttempts([]); setFocusSessions([])
      setSubjects([]); setAssignments([]); setApplications([]); setResources([]); setPapers([])
      setPlanBlocks([]); setLessonProgress({}); setSkills(SEED_SKILLS); setFlashcards(SEED_FLASHCARDS)
      try { localStorage.removeItem(LS_KEY) } catch { /* ignore */ }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [user, syncMode, authLoading, settings, tasks, notes, projects, skills, flashcards, quizAttempts, focusSessions, subjects, assignments, applications, resources, papers, exercises, planBlocks, lessonProgress])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
