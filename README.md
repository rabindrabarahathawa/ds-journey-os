# DS Journey OS

**Personal BSc CS (Data Science) + AI Engineering learning, career and productivity system.**

Strategy: **Data Science is the foundation. AI Engineering is the specialization.**
Job-ready by 2030. Senior AI Engineer / AI specialist by 2035. Deep understanding, not certificates.

Built for Rabindra — BSc Computer Science (Data Science), Galgotias University, India.

## What it is

A complete learning operating system with 19 sections:

| Section | What it does |
|---|---|
| Dashboard | Today's overview, continue learning, recommendations from real records, priority engine, career timeline |
| My Degree | Semester subjects, marks, attendance, assignments — mapped to curriculum tracks (never assumed = syllabus) |
| Curriculum | 9 tracks (A–I), 197 courses, 974 lessons |
| Courses | Per-course pages: lessons, status, evidence-based mastery, prerequisites, resources |
| Learning Roadmap | Dependency chains + visual map, what unlocks what, prerequisite warnings (with override) |
| AI Engineering | Track F — the primary specialization (56 courses: foundations, GenAI, RAG, agents, production, safety) |
| Data Science | Track C — Python data stack, EDA, visualisation, BI |
| Mathematics | Track B — linear algebra, calculus, probability, statistics, optimisation |
| Projects | Project laboratory with quality checklist + review scorecard; projects are skill evidence |
| Skill Matrix | 19 skills, 5 levels, evidence required for Advanced/Professional; career readiness by role |
| Study Planner | Intelligent daily plan (overdue tasks, revision due, next lesson, assignments) + time blocks; never overwrites a confirmed schedule |
| Focus Room | Pomodoro / deep-work timers, distraction log, session completion reports |
| Notes | Markdown vault with LaTeX, code blocks, tags, templates, search |
| Revision Center | Spaced repetition (Day 1/3/7/14/30/60), flashcards, mistake tracking, exam mode |
| Assessments | Quiz attempts, accuracy from real data, weak-topic detection |
| Career Center | 2030/2035 countdowns, applications funnel, portfolio, readiness by role |
| Analytics | Recharts from real records only — focus, progress by track, best focus hours |
| AI Learning Assistant | Real AI via Supabase Edge Function (Gemini, server-side key only), or clearly-labelled local suggestions when not configured |
| Settings | Auth, theme, primary cloud provider, export, account deletion, Supabase setup |

## Core principles (enforced in code)

- **Mastery is earned, never automatic.** A lesson becomes Mastered only when all five evidence checks are ticked: understanding, practice, assessment, revision, independent implementation. Opening a lesson or watching a video never masters it.
- **No fake progress.** Everything starts at 0. Analytics are computed from real records; empty data shows 0.
- **Seniority is never granted by courses.** The Career Center distinguishes learning progress from professional experience.
- **One cloud provider.** Pick AWS, Azure or GCP in Settings; the others are optional.

## Tech stack

React 19 + TypeScript + Vite, Tailwind CSS v4, React Router, Recharts, Lucide icons, Supabase (PostgreSQL, Auth, Storage, Edge Functions), Cloudflare Pages.

## Quick start (local)

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # production build -> dist/
npm run seed         # regenerate supabase/seed.sql from src/data/curriculum.ts
```

Without Supabase keys the app runs in **Local mode** — data is stored in the browser only, and the UI says so plainly. Nothing is faked.

## Deploy

See **[DEPLOY.md](DEPLOY.md)** — Supabase project + migrations, Cloudflare Pages env vars, custom domain `datascience.rabindrapandit.com.np`.

## Structure

```
src/
  data/curriculum.ts     # all 9 tracks / 197 courses / 974 lessons (single source of truth)
  lib/supabase.ts        # Supabase client (anon key only, never service-role)
  lib/store.tsx          # data layer: Supabase write-through + labelled local cache
  lib/utils.ts           # mastery rules, spaced repetition, progress maths
  components/            # Layout (sidebar, Cmd+K palette), ui kit
  pages/                 # 19 pages
supabase/
  migrations/001_init.sql        # ~50 user tables, RLS, indexes, storage buckets
  migrations/002_curriculum.sql  # shared curriculum tables (read-only for users)
  seed.sql                        # generated curriculum seed (no user progress)
  functions/ai-assistant/         # Edge Function (server-side API key only)
public/
  _headers  _redirects  manifest.webmanifest  sw.js
  lesson-notes/  # one detailed notes PDF per lesson (974), bundled with the app
wrangler.toml  DEPLOY.md  BUILD_REPORT.md
```

## Lesson notes (PDF)

Every lesson links to its own detailed notes PDF from the lesson page ("Lesson Notes (PDF)", opens in a new tab) — including lessons whose video is still pending. The PDFs live in `public/lesson-notes/` (same track/course folder layout as the notes folder), and `src/data/lessonNotes.ts` maps each lesson key (`COURSE-ID|Lesson title`) to its URL. No PDF is faked: if a lesson ever has no PDF, no link is shown.

## PWA

Installable (manifest + service worker). The service worker caches the app shell only — user data is never cached and never overwritten from cache; the store always prefers newer server data.
