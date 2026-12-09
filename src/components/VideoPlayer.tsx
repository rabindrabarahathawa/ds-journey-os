import { useState } from 'react'
import { Play, X } from 'lucide-react'
import type { LessonVideo } from '../data/lessonVideos'

/**
 * In-app YouTube player. Uses the privacy-enhanced youtube-nocookie embed
 * and plays INSIDE the app — the user is never redirected to YouTube.
 * A lesson is never marked complete/mastered from watching; the player only
 * teaches. Mastery still needs the five evidence checks.
 */
export function VideoPlayer({ video, compact }: { video: LessonVideo; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-2 flex w-full items-center gap-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-left transition hover:border-red-300 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/30 dark:hover:bg-red-950/50"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
          <Play size={16} fill="currentColor" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-medium">{video.title}</span>
          <span className="block truncate text-xs text-[var(--muted)]">
            {video.channel}{video.duration ? ` · ${video.duration}` : ''} · plays in-app
          </span>
        </span>
      </button>
    )
  }
  return (
    <div className="mt-2 overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-2 bg-[var(--surface-muted)] px-3 py-2">
        <p className="min-w-0 truncate text-xs font-medium">{video.title} — {video.channel}</p>
        <button onClick={() => setOpen(false)} className="shrink-0 rounded-md p-1 hover:bg-[var(--surface)]" aria-label="Close video">
          <X size={15} />
        </button>
      </div>
      <div className="relative aspect-video w-full bg-black">
        <iframe
          className="absolute inset-0 h-full w-full"
          src={`https://www.youtube-nocookie.com/embed/${video.youtubeId}?rel=0`}
          title={video.title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      </div>
      <p className="bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted)]">
        Why this video: {video.whyBest}
      </p>
      {!compact ? null : null}
    </div>
  )
}
