# DEPLOY.md — DS Journey OS on Cloudflare Pages + Supabase

Target: **https://datascience.rabindrapandit.com.np**

Do the steps in order. Nothing here needs a terminal on your phone — every step is a web dashboard, except the one-time `git push` from a computer (or GitHub web upload).

## Step 1 — Create a Supabase project (10 min)

1. Go to https://supabase.com/dashboard → **New project**.
2. Name: `ds-journey-os`. Pick a strong database password and **save it somewhere safe** (password manager). Region: closest to India (Mumbai / Singapore).
3. Wait for the project to provision.
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `https://<your-project-ref>.supabase.co`
   - **anon / publishable key** → the long `eyJ…` key labelled *anon public*.
   - ⚠️ **Never copy the `service_role` key into this app.** It bypasses RLS and must never ship to a browser.

## Step 2 — Run the database migrations (10 min)

1. In Supabase Dashboard → **SQL Editor → New query**.
2. Paste the entire contents of `supabase/migrations/001_init.sql` → **Run**. It creates ~50 user tables, indexes, RLS policies and 4 private storage buckets (`syllabus`, `note-attachments`, `project-files`, `datasets`).
3. New query → paste `supabase/migrations/002_curriculum.sql` → **Run**. Curriculum tables + skill catalogue.
4. New query → paste `supabase/seed.sql` → **Run**. Seeds the 9 tracks, 175 courses and 816 lessons. **No user progress is seeded** — everything starts at 0.
5. Verify: **Table Editor** should show `curriculum_tracks` (9 rows) and `courses` (175 rows).

## Step 3 — Push the code to GitHub

```bash
cd ds-journey-os
git init
git add .
git commit -m "DS Journey OS v1"
git branch -M main
git remote add origin https://github.com/<your-username>/ds-journey-os.git
git push -u origin main
```

(Or upload the folder via github.com → New repository → "uploading an existing file".)
`.gitignore` already excludes `node_modules/`, `dist/` and `.env` — secrets can never be committed by accident.

## Step 4 — Deploy on Cloudflare Pages (10 min)

1. Go to https://dash.cloudflare.com → **Workers & Pages → Create → Pages → Connect to Git**.
2. Select the `ds-journey-os` repo.
3. Build settings:
   - **Framework preset:** Vite
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Root directory:** `/` (repo root)
4. **Environment variables** (Pages → Settings → Environment variables, add for **Production**):
   - `VITE_SUPABASE_URL` = your Project URL from Step 1
   - `VITE_SUPABASE_ANON_KEY` = your anon key from Step 1
5. **Save and Deploy.** First deploy takes ~2 minutes. You get a `*.pages.dev` URL — open it and check the app loads.

## Step 5 — Custom domain `datascience.rabindrapandit.com.np`

1. In Cloudflare Dashboard → **Pages → ds-journey-os → Custom domains → Set up a custom domain**.
2. Enter `datascience.rabindrapandit.com.np` → **Continue → Activate domain**.
3. Cloudflare adds the DNS record automatically if `rabindrapandit.com.np` is already on Cloudflare DNS. If the domain is managed elsewhere, add a **CNAME** record:
   - Name: `datascience` · Target: `<your-project>.pages.dev` · Proxy: on (orange cloud).
4. Wait for SSL (usually a few minutes). Then open https://datascience.rabindrapandit.com.np.

## Step 6 — Supabase Auth redirect URLs

1. Supabase Dashboard → **Authentication → URL Configuration**.
2. **Site URL:** `https://datascience.rabindrapandit.com.np`
3. **Redirect URLs:** add `https://datascience.rabindrapandit.com.np/**` (and your `*.pages.dev` URL too).
4. This enables email confirmation and magic-link sign-in.

## Step 7 (optional) — AI Learning Assistant

The assistant works without this (labelled local suggestions), but for real AI:

```bash
# Install Supabase CLI once, then:
supabase login
supabase link --project-ref <your-project-ref>
# Gemini (recommended — the Edge Function tries gemini-2.0-flash, then gemini-1.5-flash):
supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
# (Alternatives, if you prefer them: OPENAI_API_KEY or ANTHROPIC_API_KEY.)
supabase functions deploy ai-assistant
```

The key lives only as a server secret — it is NEVER written into any file,
commit, `.env` file, or frontend bundle. If it is not set, the function
returns 503 ("AI not configured") and the app falls back to labelled local
suggestions — it never pretends to be AI. Answers from Gemini are labelled
"Gemini answer · gemini-2.0-flash" in the chat.

## Step 8 — Verify (acceptance checklist)

- [ ] Sign up with your email, confirm, sign in.
- [ ] Create a task, a note, a project — refresh the page: they are still there.
- [ ] Open a course, set a lesson to Learning, tick evidence boxes — Mastered stays blocked until all 5 are ticked.
- [ ] Start a focus session, stop it — it appears in Focus history and Analytics.
- [ ] Add a flashcard, grade it — next review date moves (Day 1/3/7/14/30/60).
- [ ] Export JSON from Settings — your data downloads.
- [ ] Open the site on your phone — bottom nav works, layout fits.
- [ ] Toggle dark mode in the top bar.

## Troubleshooting

| Problem | Fix |
|---|---|
| App shows "Local mode" | `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` missing in Pages env vars → add them, then **Retry deployment**. |
| Sign-in email never arrives | Check Supabase Auth → URL Configuration (Step 6) and your spam folder. |
| "Row level security" errors on save | Migrations 001/002 not run, or you are not signed in. Run the SQL again. |
| 404 on refresh of a deep link | `public/_redirects` provides the SPA fallback; redeploy if it is missing from `dist/`. |
| Build fails on Pages | Check the Pages deploy log; locally run `npm run build` — it must pass first. |

## Updating later

Push to `main` → Cloudflare redeploys automatically. For curriculum changes, edit `src/data/curriculum.ts`, run `npm run seed` to regenerate `supabase/seed.sql`, and re-run the seed in the SQL Editor (inserts are `on conflict do update`, so existing data is safe). New tables go in a new file `supabase/migrations/003_*.sql` — never edit 001/002 after they have run in production.
