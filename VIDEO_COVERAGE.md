# Video Coverage — DS Journey OS

Generated from `research/videos-*.json` via `scripts/generate-lesson-videos.mjs`.
Every `youtube_id` in `src/data/lessonVideos.ts` was copied from a real YouTube
search result. No ID was invented.

## Totals

- **Covered: 743 / 816 lessons (91%)**
- **Pending: 73 lessons** — no verified best video found yet. The app shows
  "Video pending" for these; a video is added only when one is verified.

## Embed fix (2026-12-10)

4 video IDs were found blocked/unavailable and replaced 1:1 (coverage
unchanged at 743/816) — full audit in `research/embed-audit.md`, fix report
in `VIDEO_FIX_REPORT.md`:
- `3LPJfIKxwWc` (CS50 Lecture 0, embedding disabled) → `LfaMVlDaQ24`
  (freeCodeCamp CS50 2023) — 12 lessons
- `BbJhf-kQFpE` (oEmbed 404) → `mXW7JHJM34k` (freeCodeCamp SQL Analytics) — 6 lessons
- `z_Q0le0lIKQ` (oEmbed 401) → `eMlx5fFNoYc` (3Blue1Brown attention) — 4 lessons
- `E8P-wrvkIws` (oEmbed 403) → `LPZh9BOjkQs` (3Blue1Brown LLMs) — 3 lessons

The player now also falls back automatically (nocookie → youtube.com →
clear message + same-course alternative → YouTube link as last resort).

## Pending lessons (73)

- Track A (8): Debugging basics; Design patterns intro; DBMS lab work; Query
  optimization; Sockets programming; Wireshark basics; Bash scripting; Timed
  problem practice.
- Track B (20): Exponents and logarithms; Sequences and series; Sample spaces
  and events; Measures of centre/spread; Skewness and kurtosis; Outliers;
  Summary statistics in Python; Confidence intervals; t-tests, chi-square,
  ANOVA; Boolean algebra; Convex functions; Stochastic gradient descent;
  Learning rates and momentum; Constrained optimization; Lagrange multipliers;
  Regularisation maths; Bias–variance tradeoff; Kernel methods; Information
  theory basics.
- Track D (1): Partial dependence.
- Track E (1): TF vs PyTorch.
- Track F (32): Logging and config; Caching and queues; State and sessions;
  Prompt versioning and testing; Licences; Updating and versioning; Access
  control; Cache invalidation; Queues and workers; Long-running AI jobs;
  Retries and idempotency; Job monitoring; Prompt compression; Cost
  dashboards; Graceful degradation; Reliability patterns; Running benchmarks;
  Benchmark limitations; Custom benchmarks; PII redaction; PII in prompts;
  Data retention; Regional regulations; Privacy-preserving design; Bias and
  fairness; Transparency; User consent; Responsible AI checklists; Model
  inventories; Risk assessment; Audit trails; Governance frameworks.
- Track G (1): Incident handling.
- Track H (1): Comparing providers honestly.
- Track I (9): Regularisation advances; Architecture search; Architecture
  papers; Fine-tuning papers; Hypotheses; Controls; Statistical rigour;
  System design interviews; Capstone design.

## Method

- One best video per lesson where a good one exists, else per course-topic
  cluster (long authoritative course videos reused across the lessons they
  cover, with the covering section noted in `whyBest`).
- Ranked by channel authority, views, recency and relevance to the exact topic.
- Two non-English picks to revisit: F-51 benchmarks (Persian, English
  subtitles) and I-13 ablations (Hindi/Hinglish).
- Re-run the generator after any research update:
  `node scripts/generate-lesson-videos.mjs`
