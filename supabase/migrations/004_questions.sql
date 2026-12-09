-- DS Journey OS — Migration 004: question bank + exam attempts
-- Question bank is shared structure (one bank per lesson); attempts are per-user.
-- Types: mcq | very-short | short | long | very-long | practical
-- Grading: MCQ auto-graded in-app; short/very-short keyword-checked in-app;
-- long/very-long/practical rubric self-check in-app. No external exam site.

create table if not exists public.question_bank (
  id text primary key, -- e.g. 'A-03|Functions and modules|mcq-1'
  lesson_id text not null,
  course_id text not null,
  type text not null check (type in ('mcq', 'very-short', 'short', 'long', 'very-long', 'practical')),
  question text not null,
  options jsonb, -- MCQ options (array of 4 strings); null for other types
  answer text not null, -- correct option (MCQ) or model answer / key points
  explanation text not null default '',
  keywords jsonb, -- short-answer auto-check keywords (array of strings)
  marks int not null default 1 check (marks between 1 and 10),
  rubric text, -- marking rubric for long/practical questions
  created_at timestamptz not null default now()
);

create index if not exists idx_question_bank_lesson on public.question_bank (lesson_id);
create index if not exists idx_question_bank_course on public.question_bank (course_id);

alter table public.question_bank enable row level security;

drop policy if exists "question_bank_read_all" on public.question_bank;
create policy "question_bank_read_all" on public.question_bank
  for select using (true);

-- Exam attempts (strict in-app exams). One row per exam taken.
create table if not exists public.exam_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('lesson-quiz', 'course-exam', 'track-mock')),
  course_id text,
  track_id text,
  lesson_id text,
  total_marks int not null default 0,
  scored_marks numeric not null default 0,
  negative_marks numeric not null default 0,
  tab_switches int not null default 0,
  auto_submitted boolean not null default false,
  answers jsonb not null default '{}'::jsonb,
  weak_topics jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  submitted_at timestamptz
);

create index if not exists idx_exam_attempts_user on public.exam_attempts (user_id, started_at desc);

alter table public.exam_attempts enable row level security;

drop policy if exists "exam_attempts_own" on public.exam_attempts;
create policy "exam_attempts_own" on public.exam_attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
