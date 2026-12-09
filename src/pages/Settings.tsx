import { useState } from 'react'
import logoUrl from '../assets/logo.svg'
import { useStore } from '../lib/store'
import { supabase, supabaseConfigured } from '../lib/supabase'
import { download, toCSV } from '../lib/utils'
import { Badge, Btn, Card, Crumb, Field, SectionTitle, inputCls } from '../components/ui'

/**
 * AI model chain — copied from the deployed Edge Function source
 * (supabase/functions/ai-assistant/index.ts). The browser cannot see the
 * server-side key, so "configured / not configured" is only ever reported
 * after a real test call, never assumed.
 */
const GEMINI_CHAIN = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'gemini-flash-latest']

export default function SettingsPage() {
  const s = useStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [aiTest, setAiTest] = useState<'idle' | 'testing' | 'ok' | 'not-configured' | 'error'>('idle')
  const [aiTestDetail, setAiTestDetail] = useState('')
  const [aiModel, setAiModel] = useState('')

  const auth = async (mode: 'in' | 'up') => {
    setMsg('')
    const err = mode === 'in' ? await s.signIn(email, password) : await s.signUp(email, password)
    setMsg(err ?? (mode === 'in' ? 'Signed in.' : 'Account created. Check your email to confirm, then sign in.'))
  }

  /** Real check: asks the Edge Function one trivial question. The answer
   *  proves the key is set; a 503 proves it is not. Nothing is guessed. */
  const testAi = async () => {
    if (!supabaseConfigured || !supabase) { setAiTest('not-configured'); setAiTestDetail('No Supabase project is connected, so the Edge Function cannot be reached.'); return }
    setAiTest('testing')
    setAiTestDetail('')
    try {
      const { data, error } = await supabase.functions.invoke('ai-assistant', {
        body: { question: 'Reply with the single word OK.', level: 'beginner', context: { settingsTest: true } },
      })
      if (!error && data?.answer) {
        setAiTest('ok')
        setAiModel(typeof data.model === 'string' ? data.model : '')
        setAiTestDetail(`The Edge Function answered (model: ${typeof data.model === 'string' ? data.model : 'unknown'}). AI is configured.`)
      } else {
        const reason = (data as { error?: string } | null)?.error ?? error?.message ?? 'no answer'
        if (reason.includes('AI not configured')) {
          setAiTest('not-configured')
          setAiTestDetail('The Edge Function replied that no server-side API key is set. Set GEMINI_API_KEY as an Edge Function secret and redeploy.')
        } else {
          setAiTest('error')
          setAiTestDetail(`The Edge Function did not answer: ${reason}`)
        }
      }
    } catch (e) {
      setAiTest('error')
      setAiTestDetail(`Test call failed: ${e instanceof Error ? e.message : 'unknown error'}`)
    }
  }

  const exportNotesMd = () => {
    const md = s.notes.map((n) => `# ${n.title}\n\nCategory: ${n.category}\nTags: ${n.tags.join(', ')}\n\n${n.body}\n`).join('\n---\n\n') || 'No notes yet.'
    download('ds-journey-notes.md', md, 'text/markdown')
  }

  const counts = [
    ['Tasks', s.tasks.length], ['Notes', s.notes.length], ['Projects', s.projects.length],
    ['Quiz attempts', s.quizAttempts.length], ['Focus sessions', s.focusSessions.length],
    ['Subjects', s.subjects.length], ['Assignments', s.assignments.length],
    ['Applications', s.applications.length], ['Flashcards', s.flashcards.length],
    ['Lessons with progress', Object.keys(s.lessonProgress).length],
  ] as const

  return (
    <div>
      <Crumb items={[{ label: 'Dashboard', to: '/' }, { label: 'Settings' }]} />
      <SectionTitle title="Settings" sub="Profile, goals, theme, cloud provider, AI status, data export and deletion." />
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <Card className="mb-4">
            <div className="mb-3 flex items-center gap-3">
              <img src={logoUrl} alt="DS Journey OS logo" className="h-11 w-11 rounded-xl" />
              <div>
                <p className="font-semibold leading-tight">DS Journey OS</p>
                <p className="text-xs text-[var(--muted)]">Data Science foundation · AI Engineering specialization</p>
              </div>
            </div>
            <SectionTitle title="Profile" />
            <div className="space-y-3">
              <Field label="Display name">
                <input className={inputCls} value={s.settings.displayName ?? ''} onChange={(e) => s.updateSettings({ displayName: e.target.value })} placeholder="Your name" />
              </Field>
              <p className="text-sm">Email: <strong>{s.user?.email ?? 'Not signed in'}</strong> {s.user ? (supabaseConfigured ? '(Supabase Auth)' : '(Local mode — no server account)') : ''}</p>
              <p className="text-xs text-[var(--muted)]">Sync mode: <strong>{s.syncMode}</strong>. {s.syncMode === 'local' ? 'Data is stored in this browser only (offline cache). Connect Supabase to sync across devices.' : 'Data syncs to your Supabase project (RLS: only your rows).'}</p>
            </div>
          </Card>

          <Card className="mb-4">
            <SectionTitle title="Account & authentication" />
            {s.user ? (
              <div>
                <p className="text-sm">Signed in as <strong>{s.user.email}</strong></p>
                <div className="mt-3"><Btn variant="outline" onClick={() => void s.signOut()}>Sign out</Btn></div>
              </div>
            ) : (
              <div className="space-y-2">
                <Field label="Email"><input type="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label="Password"><input type="password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
                <div className="flex gap-2">
                  <Btn onClick={() => void auth('in')}>Sign in</Btn>
                  <Btn variant="outline" onClick={() => void auth('up')}>Create account</Btn>
                </div>
                {msg ? <p className="text-sm text-[var(--muted)]">{msg}</p> : null}
                <p className="text-xs text-[var(--muted)]">Supabase Auth: email/password + magic link. In Local mode (no Supabase keys) sign-in just unlocks the local workspace on this device.</p>
              </div>
            )}
            <div className="mt-4 border-t pt-4">
              <SectionTitle title="Supabase connection" />
              <p className="text-sm">{supabaseConfigured ? <Badge tone="green">Connected</Badge> : <Badge tone="amber">Not configured — Local mode</Badge>}</p>
              <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-[var(--muted)]">
                <li>Create a project at supabase.com and run <code>supabase/migrations/*.sql</code> + <code>supabase/seed.sql</code> in the SQL Editor.</li>
                <li>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in Cloudflare Pages → Settings → Environment variables (never the service-role key).</li>
                <li>Deploy the <code>ai-assistant</code> Edge Function and set its API key as a server secret: <code>supabase secrets set GEMINI_API_KEY=…</code> (Gemini; OpenAI / Anthropic also supported — see DEPLOY.md). Never commit the key to Git.</li>
                <li>Add redirect URLs in Supabase Auth: <code>https://datascience.rabindrapandit.com.np/**</code>.</li>
              </ol>
              <p className="mt-2 text-xs text-[var(--muted)]">Storage buckets (created by migration): <code>syllabus</code>, <code>note-attachments</code>, <code>project-files</code>, <code>datasets</code> — all private, RLS user-scoped.</p>
            </div>
          </Card>

          <Card>
            <SectionTitle title="AI status — honest" sub="The browser cannot see the server-side API key, so this card never guesses. Run the test to know for sure." />
            <div className="space-y-2 text-sm">
              <p>Supabase connected: <strong>{supabaseConfigured ? 'Yes' : 'No — Local mode'}</strong></p>
              <p>Edge Function <code>ai-assistant</code>: <strong>{aiTest === 'ok' ? 'Answered — AI configured' : aiTest === 'not-configured' ? 'Answered — no API key set' : aiTest === 'error' ? 'Did not answer' : aiTest === 'testing' ? 'Testing…' : 'Unknown — not tested yet'}</strong></p>
              {aiTest === 'ok' && aiModel ? <p>Model that answered: <strong>{aiModel}</strong></p> : null}
              <p className="text-xs text-[var(--muted)]">Model chain in the deployed function (first available wins): {GEMINI_CHAIN.join(' → ')}. Fallbacks if no Gemini key: OpenAI gpt-4o-mini, then Anthropic claude-3-5-haiku-latest. The key lives only as a server secret — it is never in this app.</p>
              {aiTestDetail ? <p className="text-sm">{aiTestDetail}</p> : null}
              <div><Btn variant="outline" onClick={() => void testAi()}>{aiTest === 'testing' ? 'Testing…' : 'Test AI connection'}</Btn></div>
            </div>
          </Card>
        </div>

        <div>
          <Card className="mb-4">
            <SectionTitle title="Learning goals" />
            <div className="space-y-3">
              <Field label="Theme">
                <select className={inputCls} value={s.settings.theme} onChange={(e) => s.updateSettings({ theme: e.target.value as 'light' | 'dark' | 'system' })}>
                  <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
                </select>
              </Field>
              <Field label="Primary cloud provider (Track H — pick ONE)">
                <select className={inputCls} value={s.settings.primaryCloud} onChange={(e) => s.updateSettings({ primaryCloud: e.target.value as 'AWS' | 'Azure' | 'GCP' })}>
                  <option value="AWS">AWS</option><option value="Azure">Azure</option><option value="GCP">Google Cloud</option>
                </select>
              </Field>
              <p className="text-xs text-[var(--muted)]">You only need to master one provider. The others are optional, learned when necessary. This choice is stored as your single primary — the app never claims you are learning all three.</p>
              <Field label="Daily learning target (minutes)"><input type="number" min={0} className={inputCls} value={s.settings.dailyTargetMinutes} onChange={(e) => s.updateSettings({ dailyTargetMinutes: Number(e.target.value) })} /></Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label="Target job year"><input type="number" className={inputCls} value={s.settings.targetJobYear} onChange={(e) => s.updateSettings({ targetJobYear: Number(e.target.value) })} /></Field>
                <Field label="Target senior year"><input type="number" className={inputCls} value={s.settings.targetSeniorYear} onChange={(e) => s.updateSettings({ targetSeniorYear: Number(e.target.value) })} /></Field>
              </div>
              <Field label="Specialization"><input className={inputCls} value={s.settings.specialization} onChange={(e) => s.updateSettings({ specialization: e.target.value })} /></Field>
            </div>
          </Card>

          <Card>
            <SectionTitle title="Data export & backup" sub="Your data, your files. Exports are generated locally from your records." />
            <div className="mb-3 grid grid-cols-2 gap-2 text-sm">
              {counts.map(([label, n]) => (
                <div key={label} className="flex justify-between rounded-lg border px-3 py-2"><span className="text-[var(--muted)]">{label}</span><strong>{n}</strong></div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              <Btn variant="outline" onClick={() => download('ds-journey-export.json', s.exportAll(), 'application/json')}>Full export (JSON)</Btn>
              <Btn variant="outline" onClick={() => download('tasks.csv', toCSV(s.tasks.map((t) => ({ title: t.title, status: t.status, priority: t.priority, due: t.dueDate ?? '' }))), 'text/csv')}>Tasks (CSV)</Btn>
              <Btn variant="outline" onClick={exportNotesMd}>Notes (Markdown)</Btn>
              <Btn variant="outline" onClick={() => download('projects.json', JSON.stringify(s.projects, null, 2), 'application/json')}>Projects (JSON)</Btn>
            </div>
            <p className="mt-2 text-xs text-[var(--muted)]">Automatic backup is NOT claimed: with Supabase connected, your data lives in PostgreSQL (backed up by Supabase's own backups). In Local mode, export regularly — the browser cache is the only copy.</p>
            <div className="mt-4 border-t pt-4">
              <p className="text-sm font-medium text-red-600">Delete my account data</p>
              <p className="text-xs text-[var(--muted)]">Deletes all local records (tasks, notes, projects, progress, sessions). In Supabase mode, also delete your account in Supabase Auth → Users. This cannot be undone.</p>
              {!confirmDelete ? (
                <Btn variant="danger" onClick={() => setConfirmDelete(true)}>Delete all my data…</Btn>
              ) : (
                <div className="flex gap-2">
                  <Btn variant="danger" onClick={() => { s.deleteAllData(); setConfirmDelete(false) }}>Yes, delete everything</Btn>
                  <Btn variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Btn>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
