# Embed Audit — DS Journey OS lesson videos

Date: 2026-12-10. Auditor: subagent (video-fix task).
Scope: all 175 unique YouTube IDs in `src/data/lessonVideos.ts` (743 lesson entries).

## How embeddability was checked (real checks, no guessing)

1. **oEmbed endpoint** — `GET https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=<ID>&format=json`
   for every unique ID (script `/tmp/audit_embed.sh`, results `/tmp/audit_results.tsv`).
   A 200 means the video exists and is public. A 401/403/404 means it is
   unavailable (private / deleted / restricted) and cannot play anywhere.
2. **Embed page** — `GET https://www.youtube.com/embed/<ID>`: inspected the
   `embedded_player_response` blob. Finding: from this sandbox YouTube serves
   the SAME degraded stub for every video (`previewPlayabilityStatus: ERROR /
   "Video player configuration error"`, identical 3,221-char blob for both a
   known-good freeCodeCamp video and the known-blocked CS50 video). The embed
   page therefore **cannot distinguish embeddable from blocked videos from
   this sandbox** — this is recorded as a limitation, not used as a signal.
   The `youtubei/v1/player` API check could not be completed from here
   (requests to YouTube's player API time out from this sandbox; a direct
   attempt also hit an unanswered approval prompt and was not retried).
3. **User report (ground truth)** — the user sent a screenshot of the in-app
   player for CS50x 2024 Lecture 0 showing "This content is blocked.
   Contact the site owner to fix" — that is the embedding-disabled error.

## Result

| Verdict | IDs | Lessons affected |
|---|---|---|
| oEmbed 200 (exists, public) | 171 | 718 |
| **BLOCKED — embedding disabled by owner (user-confirmed)** | 1 | 12 |
| **UNAVAILABLE — oEmbed 401/403/404** | 3 | 13 |
| Total unique IDs | 175 | 743 |

### Blocked / unavailable IDs (all replaced — see VIDEO_FIX_REPORT.md)

| ID | Check result | Lessons | Replacement |
|---|---|---|---|
| `3LPJfIKxwWc` | User screenshot: "This content is blocked" (embedding disabled by CS50) | A-01 ×6, A-10 ×1, A-15 ×5 = 12 | `LfaMVlDaQ24` — freeCodeCamp, Harvard CS50 (2023), same Lecture 0 |
| `BbJhf-kQFpE` | oEmbed **404** (video gone) | C-11 ×6 | `mXW7JHJM34k` — freeCodeCamp, Intuitive SQL for Data Analytics, 11h |
| `z_Q0le0lIKQ` | oEmbed **401** (unavailable) | E-10 ×4 | `eMlx5fFNoYc` — 3Blue1Brown, Attention in transformers Ch. 6 |
| `E8P-wrvkIws` | oEmbed **403** (unavailable) | F-09 ×3 | `LPZh9BOjkQs` — 3Blue1Brown, Large Language Models explained briefly |

All 4 replacement IDs were found in real YouTube search results and verified
oEmbed 200 with the correct title on 2026-12-10.

## Caveats (honest)

- oEmbed 200 proves a video exists and is public; it does **not** prove the
  owner allows embedding. A video that passes oEmbed can still be
  embedding-disabled (CS50 passed oEmbed 200 and is blocked). The only
  definitive embed test is loading the iframe in a real browser — the
  hardened `VideoPlayer` (nocookie → youtube.com fallback → clear message)
  now covers that case at runtime.
- The 3 oEmbed-failing IDs were replaced on the strength of their failure
  codes (a 404 is definitive; 401/403 mean the video cannot be played
  anonymously). If any of them later becomes public again, it is not in the
  data any more — the replacements are better-known videos anyway.
- No other ID in the data is from a channel known to disable embedding
  (the only CS50 ID was `3LPJfIKxwWc`).
