-- DS Journey OS — Migration 003: lesson videos (shared, read-only for users)
-- One best YouTube video per lesson, researched from real YouTube search
-- results (see research/videos-*.json and src/data/lessonVideos.ts).
-- Videos are structure, not user progress. Watching never grants mastery.
-- Lessons with no verified video have NO row here — the app shows "video pending".

create table if not exists public.lesson_videos (
  lesson_id text primary key, -- "COURSE-ID|Topic", e.g. 'A-03|Functions and modules'
  course_id text not null,
  youtube_id text not null check (char_length(youtube_id) = 11),
  channel text not null default '',
  title text not null default '',
  duration text,
  why_best text not null default '',
  status text not null default 'verified' check (status in ('verified', 'pending')),
  source text not null default 'youtube-search',
  created_at timestamptz not null default now()
);

create index if not exists idx_lesson_videos_course on public.lesson_videos (course_id);

alter table public.lesson_videos enable row level security;

drop policy if exists "lesson_videos_read_all" on public.lesson_videos;
create policy "lesson_videos_read_all" on public.lesson_videos
  for select using (true);

-- Writes are intentionally not granted to anon/authenticated roles:
-- videos are curated in the repo (src/data/lessonVideos.ts) and seeded by an admin.
