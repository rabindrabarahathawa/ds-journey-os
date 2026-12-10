# Video Fix Report — blocked CS50 video + embed audit

Date: 2026-12-10. Repo: `rabindrabarahathawa/ds-journey-os` (uncommitted — parent pushes).

## The reported bug

The in-app player showed "This content is blocked. Contact the site owner
to fix" for **CS50x 2024 – Lecture 0 – Scratch** (`3LPJfIKxwWc`), used for
12 lessons (A-01 ×6, A-10 ×1, A-15 ×5). The CS50 channel disabled
embedding on that upload, so no iframe (youtube-nocookie or youtube.com)
can play it in-app.

## Audit (full detail: `research/embed-audit.md`)

All **175 unique video IDs** were checked with the real YouTube oEmbed
endpoint (`/tmp/audit_results.tsv`: 172 × 200, 3 × 401/403/404).
The embed-page check was tried and found unusable from this sandbox:
YouTube serves the same degraded `previewPlayabilityStatus: ERROR` stub
for every video, including known-good freeCodeCamp videos — so it cannot
distinguish embeddable from blocked here (documented honestly in the audit).

| Result | IDs | Lessons |
|---|---|---|
| Blocked — embedding disabled (user screenshot) | 1 | 12 |
| Unavailable — oEmbed 401/403/404 | 3 | 13 |
| OK (oEmbed 200) | 171 | 718 |

## Replacements (4 IDs, 25 lessons) — all found in real YouTube search results, all oEmbed 200 verified

| Old ID | Problem | New ID | New video (title / channel) | Lessons |
|---|---|---|---|---|
| `3LPJfIKxwWc` | Embedding disabled | `LfaMVlDaQ24` | Harvard CS50 (2023) – Full Computer Science University Course / freeCodeCamp — the same David Malan Lecture 0 (Scratch) at 00:00, 26h, 7.7M views, on freeCodeCamp's channel which allows embedding | A-01 ×6, A-10, A-15 ×5 |
| `BbJhf-kQFpE` | oEmbed 404 (gone) | `mXW7JHJM34k` | Intuitive SQL For Data Analytics – Tutorial / freeCodeCamp (Vlad Gheorghe), 11h, Window Functions chapter at 06:04:11 | C-11 ×6 |
| `z_Q0le0lIKQ` | oEmbed 401 | `eMlx5fFNoYc` | Attention in transformers, step-by-step \| Deep Learning Chapter 6 / 3Blue1Brown, ~26 min (already used for E-11/F-11) | E-10 ×4 |
| `E8P-wrvkIws` | oEmbed 403 | `LPZh9BOjkQs` | Large Language Models explained briefly / 3Blue1Brown, 8 min | F-09 ×3 |

Changes were made in the source of truth (`research/videos-*.json`) and
`src/data/lessonVideos.ts` was regenerated with
`node scripts/generate-lesson-videos.mjs` — coverage unchanged at
**743/816 lessons, 73 pending, 0 unknown keys**. No old ID remains anywhere
in the research JSON or the generated data. `VIDEO_COVERAGE.md` updated
with the fix note.

## A-01 replacement — verified

`LfaMVlDaQ24` — oEmbed 200, title "Harvard CS50 (2023) – Full Computer
Science University Course", freeCodeCamp. Lecture 0 – Scratch starts at
00:00, covering exactly what A-01 needs (what a program is, variables,
I/O, control flow, functions, first programs in Scratch) plus binary for
A-10 and computational thinking for A-15.

## Player hardening (`src/components/VideoPlayer.tsx`)

The old player had no failure detection at all — a blocked embed just
showed YouTube's grey error box. Now:
1. Tries `youtube-nocookie.com` embed first (unchanged default).
2. Detects failure with the **YouTube IFrame Player API** (error 101/150 =
   embedding disabled, 100/5 = video gone, plus a 15s stall timeout —
   iframe `onError`/`onLoad` alone cannot detect a blocked embed, the
   error page still "loads").
3. On failure, retries once on the standard `www.youtube.com` embed.
4. If that also fails, shows a clear in-player message
   ("This video's owner disabled embedding…"), offers the **alternative
   video from the same course** (`alternative` prop, wired in `Courses.tsx`),
   and only as a last resort a "Watch on YouTube" link. In-app playback
   remains the default for every embeddable video.

## Verification

- `npm run build` — **PASS** (1.94s; only the pre-existing chunk-size warning).
- A-01 replacement oEmbed check — **200** with correct title (re-checked
  after regeneration, along with the other 3 replacements: all 200).
- Old IDs: `3LPJfIKxwWc` still oEmbed 200 (oEmbed cannot detect
  embedding-disabled — see audit caveats); `BbJhf-kQFpE` 404, `z_Q0le0lIKQ`
  401, `E8P-wrvkIws` 403 — all gone from the data.
- Not verified: real-browser playback of the new A-01 video (needs a
  browser click-through after deploy — the definitive embed test). The
  player fallback now covers any video that turns out blocked in a real
  browser.

## Still needs approval (not retried)

Two direct YouTube player-API checks from this sandbox hit unanswered
approval prompts and timed out (a `youtubei/v1/player` curl, and a
`yt-dlp` probe); per instructions they were not retried. They are not
needed for this fix — the oEmbed + search-result + user-report evidence
above is sufficient — but a live browser check after deploy is still the
final proof for the new A-01 video.
