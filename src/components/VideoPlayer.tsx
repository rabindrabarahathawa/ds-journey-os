import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, ExternalLink, Play, X } from 'lucide-react'
import type { LessonVideo } from '../data/lessonVideos'

/**
 * In-app YouTube player. Uses the privacy-enhanced youtube-nocookie embed
 * and plays INSIDE the app — the user is never redirected to YouTube.
 * A lesson is never marked complete/mastered from watching; the player only
 * teaches. Mastery still needs the five evidence checks.
 *
 * Fallback chain (added 2026-12-10 after CS50 Lecture 0 was found to have
 * embedding disabled by its owner — the iframe just shows "This content is
 * blocked" with no usable onError/onLoad signal, so we use the YouTube
 * IFrame Player API, which reports error 101/150 for embedding-disabled
 * videos):
 *   1. youtube-nocookie embed
 *   2. standard www.youtube.com embed (some videos allow one host only)
 *   3. clear in-player message + the lesson's alternative video (another
 *      video from the same course, if one exists)
 *   4. only as a last resort, a "Watch on YouTube" link
 */
declare global {
  interface Window { YT?: { Player: new (id: string, opts: Record<string, unknown>) => { destroy: () => void } }; onYouTubeIframeAPIReady?: () => void }
}

let apiPromise: Promise<void> | null = null
function loadIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (window.YT?.Player) return Promise.resolve()
  if (apiPromise) return apiPromise
  apiPromise = new Promise<void>((resolve) => {
    const prev = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => { prev?.(); resolve() }
    const tag = document.createElement('script')
    tag.src = 'https://www.youtube.com/iframe_api'
    tag.async = true
    document.head.appendChild(tag)
    // If the API script itself can't load, don't hang forever.
    window.setTimeout(() => resolve(), 8000)
  })
  return apiPromise
}

const EMBED_BLOCKED_CODES = new Set([101, 150]) // embedding disabled / not allowed
const NOT_FOUND_CODES = new Set([100, 5])

export function VideoPlayer({ video, alternative, compact }: { video: LessonVideo; alternative?: LessonVideo; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const [host, setHost] = useState<'nocookie' | 'youtube'>('nocookie')
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [failReason, setFailReason] = useState('')
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const playerRef = useRef<{ destroy: () => void } | null>(null)
  const hostRef = useRef(host)
  hostRef.current = host
  const triedRef = useRef(new Set<string>())

  useEffect(() => {
    if (!open) return
    let cancelled = false
    let readyTimer: number | undefined
    let stallTimer: number | undefined
    const playerId = `yt-${video.youtubeId}-${host}`
    const fail = (reason: string) => {
      if (cancelled) return
      const currentHost = hostRef.current
      if (currentHost === 'nocookie' && !triedRef.current.has('youtube')) {
        // Retry once on the standard host — some videos allow only one.
        triedRef.current.add('youtube')
        setHost('youtube')
        setStatus('loading')
        return
      }
      setFailReason(reason)
      setStatus('failed')
    }
    loadIframeApi().then(() => {
      if (cancelled) return
      const YT = window.YT
      if (!YT?.Player || !iframeRef.current) {
        // API unavailable — fall back to plain embed; the stall timer decides.
        stallTimer = window.setTimeout(() => fail('The video player did not load.'), 15000)
        return
      }
      try {
        playerRef.current = new YT.Player(playerId, {
          events: {
            onReady: () => { if (!cancelled) { window.clearTimeout(stallTimer); setStatus('ready') } },
            onStateChange: () => { if (!cancelled) setStatus('ready') },
            onError: (e: { data?: number }) => {
              if (cancelled) return
              const code = e?.data
              if (code !== undefined && EMBED_BLOCKED_CODES.has(code)) fail("This video's owner disabled embedding, so it can't play inside the app.")
              else if (code !== undefined && NOT_FOUND_CODES.has(code)) fail('This video is no longer available on YouTube.')
              else fail('This video could not be played in the app.')
            },
          },
        })
      } catch {
        fail('The video player did not load.')
      }
      // If the player never becomes ready, try the other host, then give up.
      stallTimer = window.setTimeout(() => {
        if (cancelled) return
        if (hostRef.current === 'nocookie' && !triedRef.current.has('youtube')) {
          triedRef.current.add('youtube')
          setHost('youtube')
          setStatus('loading')
        } else {
          fail('The video did not start playing.')
        }
      }, 15000)
      // Absolute guard so a stuck player can't spin forever.
      readyTimer = window.setTimeout(() => { if (!cancelled) fail('The video did not start playing.') }, 40000)
    })
    return () => {
      cancelled = true
      window.clearTimeout(stallTimer)
      window.clearTimeout(readyTimer)
      try { playerRef.current?.destroy() } catch { /* already gone */ }
      playerRef.current = null
    }
    // Re-run when the host flips (nocookie -> youtube retry).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, host, video.youtubeId])

  if (!open) {
    return (
      <button
        onClick={() => { setOpen(true); setHost('nocookie'); setStatus('loading'); setFailReason(''); triedRef.current = new Set() }}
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

  const embedHost = host === 'nocookie' ? 'www.youtube-nocookie.com' : 'www.youtube.com'
  const playerId = `yt-${video.youtubeId}-${host}`

  return (
    <div className="mt-2 overflow-hidden rounded-xl border">
      <div className="flex items-center justify-between gap-2 bg-[var(--surface-muted)] px-3 py-2">
        <p className="min-w-0 truncate text-xs font-medium">{video.title} — {video.channel}</p>
        <button onClick={() => setOpen(false)} className="shrink-0 rounded-md p-1 hover:bg-[var(--surface)]" aria-label="Close video">
          <X size={15} />
        </button>
      </div>
      {status === 'failed' ? (
        <div className="bg-[var(--surface)] p-4">
          <p className="flex items-start gap-2 text-sm font-medium">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-600" />
            {failReason || "This video can't be played inside the app."}
          </p>
          {alternative && alternative.youtubeId !== video.youtubeId ? (
            <div className="mt-3">
              <p className="mb-1 text-xs text-[var(--muted)]">Try this video from the same course instead — it plays in-app:</p>
              <VideoPlayer video={alternative} />
            </div>
          ) : null}
          <a
            href={`https://www.youtube.com/watch?v=${video.youtubeId}`}
            target="_blank"
            rel="noreferrer"
            className="mt-3 inline-flex items-center gap-1.5 text-sm text-[var(--accent)] hover:underline"
          >
            Watch on YouTube <ExternalLink size={13} />
          </a>
          <p className="mt-1 text-xs text-[var(--muted)]">Last resort only — the app always tries to play videos inside itself first.</p>
        </div>
      ) : (
        <div className="relative aspect-video w-full bg-black">
          {status === 'loading' ? (
            <div className="absolute inset-0 flex items-center justify-center text-xs text-white/70">
              Loading video{host === 'youtube' ? ' (retrying on youtube.com)…' : '…'}
            </div>
          ) : null}
          <iframe
            key={playerId}
            id={playerId}
            ref={iframeRef}
            className="absolute inset-0 h-full w-full"
            src={`https://${embedHost}/embed/${video.youtubeId}?rel=0&enablejsapi=1`}
            title={video.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          />
        </div>
      )}
      <p className="bg-[var(--surface-muted)] px-3 py-2 text-xs text-[var(--muted)]">
        Why this video: {video.whyBest}
      </p>
      {!compact ? null : null}
    </div>
  )
}
