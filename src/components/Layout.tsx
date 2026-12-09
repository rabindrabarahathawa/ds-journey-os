import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  BookOpen, Briefcase, CalendarDays, ClipboardCheck, Cpu, Database,
  FolderGit2, GraduationCap, LayoutDashboard, LayoutGrid, Library, LineChart,
  Map, Menu, Moon, RefreshCw, Search, Settings, Sigma, Sparkles, StickyNote,
  Sun, Timer, X,
} from 'lucide-react'
import { ALL_COURSES } from '../data/curriculum'
import { useStore } from '../lib/store'
import { supabaseConfigured } from '../lib/supabase'
import logoUrl from '../assets/logo.svg'

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/degree', label: 'My Degree', icon: GraduationCap },
  { to: '/curriculum', label: 'Curriculum', icon: Library },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/roadmap', label: 'Learning Roadmap', icon: Map },
  { to: '/ai-engineering', label: 'AI Engineering', icon: Cpu },
  { to: '/data-science', label: 'Data Science', icon: Database },
  { to: '/mathematics', label: 'Mathematics', icon: Sigma },
  { to: '/projects', label: 'Projects', icon: FolderGit2 },
  { to: '/skills', label: 'Skill Matrix', icon: LayoutGrid },
  { to: '/planner', label: 'Study Planner', icon: CalendarDays },
  { to: '/focus', label: 'Focus Room', icon: Timer },
  { to: '/notes', label: 'Notes', icon: StickyNote },
  { to: '/revision', label: 'Revision Center', icon: RefreshCw },
  { to: '/assessments', label: 'Assessments', icon: ClipboardCheck },
  { to: '/career', label: 'Career Center', icon: Briefcase },
  { to: '/analytics', label: 'Analytics', icon: LineChart },
  { to: '/assistant', label: 'AI Learning Assistant', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
]

const MOBILE_NAV = ['/', '/curriculum', '/planner', '/focus', '/settings']

export default function Layout() {
  const { settings, updateSettings, user, signOut, tasks, notes, projects } = useStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [query, setQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  // Theme: light / dark / system
  useEffect(() => {
    const root = document.documentElement
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
      root.classList.toggle('dark', dark)
    }
    apply()
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [settings.theme])

  // Ctrl/Cmd+K
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((v) => !v)
      }
      if (e.key === 'Escape') setPaletteOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return [] as { label: string; sub: string; to: string }[]
    const out: { label: string; sub: string; to: string }[] = []
    for (const n of NAV) if (n.label.toLowerCase().includes(q)) out.push({ label: n.label, sub: 'Page', to: n.to })
    for (const c of ALL_COURSES) if (c.title.toLowerCase().includes(q)) out.push({ label: c.title, sub: `Course · Track ${c.track}`, to: `/courses/${c.id}` })
    for (const t of tasks) if (t.title.toLowerCase().includes(q)) out.push({ label: t.title, sub: 'Task', to: '/planner' })
    for (const n of notes) if (n.title.toLowerCase().includes(q)) out.push({ label: n.title, sub: 'Note', to: '/notes' })
    for (const p of projects) if (p.name.toLowerCase().includes(q)) out.push({ label: p.name, sub: 'Project', to: '/projects' })
    return out.slice(0, 12)
  }, [query, tasks, notes, projects])

  const cycleTheme = () => {
    const next = settings.theme === 'light' ? 'dark' : settings.theme === 'dark' ? 'system' : 'light'
    updateSettings({ theme: next })
  }

  const sidebar = (
    <div className="flex h-full flex-col">
      <Link to="/" className="flex items-center gap-2.5 px-4 pb-2 pt-5" onClick={() => setSidebarOpen(false)}>
        <img src={logoUrl} alt="DS Journey OS logo" className="h-9 w-9 rounded-lg" />
        <span>
          <span className="block text-sm font-bold leading-tight">DS Journey OS</span>
          <span className="block text-[11px] text-[var(--muted)]">DS foundation · AI Engineering</span>
        </span>
      </Link>
      <nav className="scrollbar-thin flex-1 overflow-y-auto px-2 py-2">
        {NAV.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.to === '/'}
            onClick={() => setSidebarOpen(false)}
            className={({ isActive }) => `mb-0.5 flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors ${isActive ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent)]' : 'text-[var(--muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]'}`}
          >
            <n.icon size={17} />
            {n.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t p-3 text-xs text-[var(--muted)]">
        <p>{supabaseConfigured ? '● Supabase connected' : '○ Local mode — connect Supabase in Settings'}</p>
        <p className="mt-1">{user ? user.email : 'Not signed in'}</p>
        {user ? <button className="mt-2 text-[var(--accent)] hover:underline" onClick={() => void signOut()}>Sign out</button> : <Link className="mt-2 inline-block text-[var(--accent)] hover:underline" to="/settings">Sign in</Link>}
      </div>
    </div>
  )

  return (
    <div className="min-h-full">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r bg-[var(--surface)] lg:block">{sidebar}</aside>
      {/* Mobile sidebar drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setSidebarOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-[var(--surface)] shadow-xl">{sidebar}</aside>
        </div>
      ) : null}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-[var(--bg)]/90 px-3 py-3 backdrop-blur sm:px-5">
          <button className="rounded-lg p-2 hover:bg-[var(--surface-muted)] lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={18} /></button>
          <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="DS Journey OS home">
            <img src={logoUrl} alt="DS Journey OS logo" className="h-8 w-8 rounded-lg" />
            <span className="text-sm font-bold">DS Journey OS</span>
          </Link>
          <button
            onClick={() => setPaletteOpen(true)}
            className="flex flex-1 items-center gap-2 rounded-lg border bg-[var(--surface)] px-3 py-2 text-sm text-[var(--muted)] hover:border-[var(--accent)] sm:max-w-md"
          >
            <Search size={15} />
            <span className="flex-1 text-left">Search courses, notes, tasks…</span>
            <kbd className="hidden rounded border bg-[var(--surface-muted)] px-1.5 py-0.5 text-[11px] sm:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto flex items-center gap-1">
            <button className="rounded-lg p-2 hover:bg-[var(--surface-muted)]" onClick={cycleTheme} aria-label="Toggle theme" title={`Theme: ${settings.theme}`}>
              {settings.theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />}
            </button>
            <Link to="/settings" className="hidden items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-[var(--surface-muted)] sm:flex">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                {user ? user.email.slice(0, 1).toUpperCase() : 'R'}
              </span>
              <span className="max-w-32 truncate">{user ? user.email : 'Rabindra'}</span>
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl px-3 pb-24 pt-5 sm:px-5 lg:pb-10">
          <Outlet />
        </main>

        {/* Mobile bottom nav */}
        <nav className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t bg-[var(--surface)] py-1 lg:hidden">
          {MOBILE_NAV.map((to) => {
            const n = NAV.find((x) => x.to === to)
            if (!n) return null
            const active = location.pathname === to
            return (
              <NavLink key={to} to={to} className={`flex flex-col items-center gap-0.5 rounded-lg px-3 py-1.5 text-[10px] ${active ? 'text-[var(--accent)]' : 'text-[var(--muted)]'}`}>
                <n.icon size={19} />
                {n.label.split(' ')[0]}
              </NavLink>
            )
          })}
        </nav>
      </div>

      {/* Command palette */}
      {paletteOpen ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center px-3 pt-20">
          <div className="absolute inset-0 bg-black/40" onClick={() => setPaletteOpen(false)} />
          <div className="relative w-full max-w-lg overflow-hidden rounded-xl border bg-[var(--surface)] shadow-2xl">
            <div className="flex items-center gap-2 border-b px-3 py-3">
              <Search size={16} className="text-[var(--muted)]" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search or type a command…"
                className="flex-1 border-0 bg-transparent text-sm shadow-none"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results[0]) { navigate(results[0].to); setPaletteOpen(false); setQuery('') }
                }}
              />
              <button onClick={() => setPaletteOpen(false)} aria-label="Close"><X size={16} /></button>
            </div>
            <div className="max-h-80 overflow-y-auto p-1.5">
              {query.trim() === '' ? (
                <div className="p-2 text-sm text-[var(--muted)]">
                  <p className="mb-2 font-medium text-[var(--text)]">Quick actions</p>
                  {[
                    { label: 'Add task', to: '/planner' }, { label: 'Start focus session', to: '/focus' },
                    { label: 'Create note', to: '/notes' }, { label: "Open today's revision", to: '/revision' },
                    { label: 'Create project', to: '/projects' }, { label: 'Open roadmap', to: '/roadmap' },
                  ].map((a) => (
                    <button key={a.label} className="block w-full rounded-lg px-2 py-2 text-left hover:bg-[var(--surface-muted)]" onClick={() => { navigate(a.to); setPaletteOpen(false) }}>{a.label}</button>
                  ))}
                </div>
              ) : results.length === 0 ? (
                <p className="p-3 text-sm text-[var(--muted)]">No results for “{query}”.</p>
              ) : (
                results.map((r, i) => (
                  <button key={i} className="flex w-full items-center justify-between rounded-lg px-2 py-2 text-left text-sm hover:bg-[var(--surface-muted)]" onClick={() => { navigate(r.to); setPaletteOpen(false); setQuery('') }}>
                    <span>{r.label}</span>
                    <span className="text-xs text-[var(--muted)]">{r.sub}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
