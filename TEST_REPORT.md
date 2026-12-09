# Test Report — DS Journey OS overnight deep build (Phases 0–7)

Date: 2026-12-10 (night build). Repo: `rabindrabarahathawa/ds-journey-os`.
Start of use: 1 Jan 2027. Nothing in this build was pushed to GitHub
(parent pushes after verifying). No API keys anywhere in the repo.

## Build — PASS

`npm run build` (tsc + Vite) passes after every phase; final build 1.89s.
Only warning is the pre-existing >500 kB chunk-size note.

## Preview smoke test — PASS (shell level)

`vite preview` + curl: `/`, `/courses`, `/courses/A-03`, `/assessments`,
`/notes`, `/revision`, `/career`, `/analytics`, `/degree`, `/settings`,
`/planner`, `/focus`, `/skills`, `/projects` — **all HTTP 200**.
Built bundle contains `Question palette`, `Take quiz`, `youtube-nocookie`.
Note: the app is a hash-routed SPA, so curl proves the shell serves, not
that each page renders in a browser (see "Not verified" below).

## Data verification — PASS

| Check | Command | Result |
|---|---|---|
| Video coverage | `node scripts/generate-lesson-videos.mjs` | **743/816 covered, 73 pending, 0 unknown keys** |
| Question bank | `node scripts/generate-questions.mjs` | **3,264 questions; 816/816 lessons; 0 gaps** (MCQ 1,632, short 816, long 641, practical 175) |
| Lesson quiz | engine run | 4 Qs, 10 marks, 15 min, no negative marking |
| Course exam | engine run | 17 Qs, 35 marks, 60 min, negative marking on |
| Track mock | engine run | 32 Qs, 64 marks, 120 min, negative marking on |
| Grading, all correct | engine run | 35/35, negative 0 |
| Grading, one wrong MCQ | engine run | 34/35, negative 0.25 — exactly as specified |
| Planner (empty state) | engine smoke test | 175 recommendations; plan = 4×45-min P1 blocks = 180 min target |
| Planner (confirmed block) | engine smoke test | confirmed 06:00–07:00 block untouched; generation starts 07:00, no overlap |
| Focus streak/score | engine smoke test | streak 3 for Dec 8/9/10 sessions; 25/180 min + 1 distraction = score 9 |

## What was tested and passed

- **Phase 1 videos:** 743 real YouTube IDs from search results; pending
  lessons show an honest "Video pending" note in the app; player is a
  `youtube-nocookie` in-app embed (never redirects).
- **Phase 2 questions:** deterministic generation; every lesson ≥ 4 questions.
- **Phase 3 exams:** timer, palette, tab-switch policy, negative marking and
  grading verified at engine + bundle level.
- **Phase 4 pages:** Notes (templates/search/tags), Revision (1/3/7/14/30/60
  ladder), Analytics (Recharts from real records), Career (readiness formula,
  Senior capped at 49%), Degree (Sem 1–8, subject→track mapping), Settings
  (export/delete, live AI test), Assistant (per-lesson context) — all compile
  and are routed.
- **Phase 5:** Planner P1–P6 engine + Focus Room (timestamp Pomodoro,
  distraction log, session report, streaks) — engine verified in Node.
- **Phase 6:** Dashboard (track strip, weekly activity, SVG journey to 2030,
  video thumbnail), Skill Matrix (≥2 evidence for level 4/5), Project Lab
  (12 briefs, stage stepper, scorecard) — build + preview-serve verified.
- **Sync fix (Phase 7):** migration `005_phase3_6_sync.sql` adds the columns
  for exam/project/focus/plan/note/flashcard fields added in Phases 3–6, and
  the store's `sbUpsert` calls now send them. **The migration still needs to
  be run in Supabase SQL Editor** (it is not applied by this build).

## What is still pending / not verified

1. **No live browser click-through** (no agent in this build had browser
   access): exam start→answer→timer→submit→review, 3-switch auto-submit,
   note save, card grading, AI test button, plan confirm/regenerate, focus
   session save, dashboard animations on a real phone. The founder should
   click through these after deploy, or a browser agent should.
2. **Video coverage 743/816 (91%)** — 73 lessons pending (list in
   `VIDEO_COVERAGE.md`); 2 non-English picks to revisit (F-51 benchmarks,
   I-13 ablations).
3. **Question bank is generated, not hand-written** (see
   `QUESTION_COVERAGE.md`): MCQ 1 uses 95 verified definitions; other
   questions are template-generated from real topics. Quality improves by
   adding definitions to `src/data/questionDefinitions.ts`.
4. **Migrations 003, 004, 005 + seed check** still need running in Supabase
   SQL Editor (003 lesson_videos, 004 question_bank/exam_attempts, 005 sync
   columns). Seed status (9 tracks / 175 courses) still needs the signed-in
   Table Editor check.
5. **Long/practical grading is rubric self-check by design** (full marks only
   for substantive answers), not auto-judged — honest, but not a teacher.
6. One subagent (Phase 2 first attempt) errored on an output token cap; the
   phase was redone by the coordinator and verified above.

## Files changed (35, uncommitted)

New: `PHASE_PLAN.md`, `VIDEO_COVERAGE.md`, `QUESTION_COVERAGE.md`,
`TEST_REPORT.md`, `research/videos-{ab,cde,fghi}.json`,
`scripts/generate-lesson-videos.mjs`, `scripts/generate-questions.mjs`,
`src/components/VideoPlayer.tsx`, `src/data/lessonVideos.ts`,
`src/data/questionBank.ts`, `src/data/questionDefinitions.ts`,
`src/lib/exam.ts`, `src/lib/planner.ts`, `src/lib/focus.ts`,
`src/pages/Exam.tsx`, `supabase/migrations/003_lesson_videos.sql`,
`supabase/migrations/004_questions.sql`, `supabase/migrations/005_phase3_6_sync.sql`.
Modified: `src/App.tsx`, `src/lib/store.tsx`, `src/lib/types.ts`,
`src/index.css`, and pages Assessments, Courses, Notes, Revision, Analytics,
Career, Degree, Settings, Assistant, Planner, Focus, Dashboard, Skills,
Projects.
