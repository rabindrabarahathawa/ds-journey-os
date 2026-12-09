import type { FocusSession } from './types'
import { todayStr } from './utils'

/** Focus Room helpers — computed only from real saved sessions. */

export function sessionsOn(sessions: FocusSession[], date: string): FocusSession[] {
  return sessions.filter((s) => s.startedAt.slice(0, 10) === date)
}

export function focusTotals(sessions: FocusSession[], today = todayStr()): {
  todayMin: number
  weekMin: number
  totalMin: number
  sessionCount: number
} {
  const d = new Date(`${today}T00:00:00`)
  const weekStart = new Date(d)
  weekStart.setDate(d.getDate() - 6) // last 7 days incl. today
  const weekStartStr = weekStart.toISOString().slice(0, 10)
  let todayMin = 0
  let weekMin = 0
  let totalMin = 0
  for (const s of sessions) {
    const day = s.startedAt.slice(0, 10)
    totalMin += s.minutes
    if (day === today) todayMin += s.minutes
    if (day >= weekStartStr && day <= today) weekMin += s.minutes
  }
  return { todayMin, weekMin, totalMin, sessionCount: sessions.length }
}

/**
 * Consecutive days with at least one focus session, ending today — or
 * yesterday if today has no session yet (streak is not lost mid-day).
 */
export function focusStreak(sessions: FocusSession[], today = todayStr()): number {
  const days = new Set(sessions.map((s) => s.startedAt.slice(0, 10)))
  let cursor = new Date(`${today}T00:00:00`)
  if (!days.has(today)) cursor.setDate(cursor.getDate() - 1)
  let streak = 0
  while (days.has(cursor.toISOString().slice(0, 10))) {
    streak += 1
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}

export interface FocusScore {
  score: number // 0..100
  actual: number
  target: number
  distractions: number
  sessions: number
  /** Human-readable breakdown, e.g. "45/60 min · −10 for 2 distractions". */
  breakdown: string
}

/**
 * Today's focus score from real sessions only:
 * base = actual minutes vs daily target (capped at 100), minus 5 points per
 * distraction (capped at −25). No sessions → 0.
 */
export function focusScoreForDay(
  sessions: FocusSession[],
  date: string,
  targetMinutes: number,
): FocusScore {
  const day = sessionsOn(sessions, date)
  const actual = day.reduce((n, s) => n + s.minutes, 0)
  const distractions = day.reduce((n, s) => n + (s.distractions?.length ?? 0), 0)
  const base = targetMinutes > 0 ? Math.min(100, Math.round((actual / targetMinutes) * 100)) : 0
  const penalty = Math.min(25, distractions * 5)
  const score = day.length === 0 ? 0 : Math.max(0, base - penalty)
  return {
    score,
    actual,
    target: targetMinutes,
    distractions,
    sessions: day.length,
    breakdown:
      day.length === 0
        ? 'No focus session yet today.'
        : `${actual}/${targetMinutes} min focused · −${penalty} for ${distractions} distraction${distractions === 1 ? '' : 's'}`,
  }
}
