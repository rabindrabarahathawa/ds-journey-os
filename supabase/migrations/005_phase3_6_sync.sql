-- DS Journey OS — Migration 005: sync columns for fields added in Phases 3–6.
-- Additive only (no drops, no renames). Until this runs, the new fields live
-- in the local cache only; after it runs they sync to Supabase.
-- Run in Supabase Dashboard -> SQL Editor, after 001–004.

alter table public.quiz_attempts
  add column if not exists kind text,
  add column if not exists exam_id text,
  add column if not exists tab_switches int not null default 0,
  add column if not exists auto_submitted boolean not null default false,
  add column if not exists negative numeric not null default 0,
  add column if not exists answers jsonb not null default '{}'::jsonb;

alter table public.projects
  add column if not exists evidence jsonb not null default '[]'::jsonb;

alter table public.focus_sessions
  add column if not exists lesson text,
  add column if not exists planned_minutes int,
  add column if not exists objective_met boolean;

alter table public.daily_plans
  add column if not exists generated boolean not null default false;

alter table public.notes
  add column if not exists lesson text;

alter table public.revision_cards
  add column if not exists interval_idx int not null default 0;
