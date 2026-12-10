# Video Coverage — DS Journey OS

Generated from `research/videos-*.json` via `scripts/generate-lesson-videos.mjs`.
Every `youtube_id` in `src/data/lessonVideos.ts` was copied from a real YouTube
search result. No ID was invented.

## Totals

- **Covered: 742 / 816 lessons (91%)**
- **Pending: 74 lessons** — no verified best video found yet. The app shows
  "Video pending" for these; a video is added only when one is verified.

## Neso Academy — DBMS (2026-12-10)

All **91 videos** of Neso Academy's DBMS course (playlist
`PLBlnK6fEyqRiyryTrbKHX1Sh9luYI0dhX`, from the course page the user sent:
nesoacademy.org/cs/14-database-management-systems-dbms) are in the app —
every ID verified via YouTube oEmbed as author "Neso Academy" (90/91 titles
matched exactly; the one mismatch is only a curly apostrophe in "Codd's").
Each video appears in exactly one lesson (no sharing). A lesson can have MANY
videos: the primary plays first, the rest are listed below it as
`extraVideos`, all playable in-app.

Videos per lesson:
- A-06 DBMS concepts — **15 videos** (primary: "Introduction to Database
  Management Systems (DBMS)" + 14 more: Definition, Applications, File
  System vs DBMS, Three Tier Architecture, View of Data, Instances and
  Schemas, Database Users, DBA, Data Models, Architecture Parts 1–2,
  History, Languages and Software, Solved Questions)
- A-06 Relational model — **30 videos** (primary: "Introduction to
  Relational Databases" + Codd's 12 Rules, Schema, Keys, Schema Diagrams,
  Relational Query Languages, Relational Algebra incl. Select/Project/
  Union/Difference/Cartesian/Rename/Intersection/Assignment/Natural Join/
  Division/Outer Join, NULL Values, Tuple + Domain Relational Calculus,
  solved problems, Rapid Fire Quiz)
- A-06 ER modelling — **16 videos** (primary: "Introduction to E-R Model
  (Part 1)" + Database Design, E-R Model Part 2, Attribute Types, Mapping
  Cardinalities, ER Diagram, Mapping Cardinality, Participation Constraints,
  University/Banking/Hospital ER diagrams, Extended ER, solved problems,
  Rapid Fire Quiz)
- A-06 Transactions and ACID — **1 video** ("Transaction Control Language
  (TCL)"). Honest note: Neso's DBMS course has no dedicated ACID-theory
  video; TCL (COMMIT/ROLLBACK/SAVEPOINT) is the closest Neso video on
  transactions.
- A-06 DBMS lab work — **1 video** ("MySQL Practicals")
- A-07 SELECT, WHERE, ORDER BY — **16 Neso extras** on top of the existing
  freeCodeCamp primary (SQL intro, DELETE/SELECT, ORDER BY, LIKE, IN,
  BETWEEN, Alias, TOP/LIMIT, NULL Functions, ANY/ALL, CASE, Comments, SQL
  Solved Problems 1–3, SQL Rapid Fire Quiz)
- A-07 GROUP BY and HAVING — **2 Neso extras** (Aggregate Functions,
  GROUP BY and HAVING Clause)
- A-07 Joins — **1 Neso extra** (Joins in SQL)
- A-07 Schema design practice — **9 Neso extras** (DDL, CREATE, Constraints,
  Constraint examples, PK/FK, ALTER, TRUNCATE/DROP/RENAME, INSERT/UPDATE, DCL)

Total Neso DBMS videos in the app: **91** (63 in A-06 + 28 extras in A-07).

Honest gaps (no Neso video exists for these in this course — checked by
YouTube search; the closest videos found are by Gate Smashers /
Decomplexify / Studytonight, not Neso, so they were NOT used):
- A-06 Normalization (1NF–3NF) — pending
- A-06 Indexing — pending
- A-07 Query optimization — pending

Slides/PPT: no direct per-lesson PPT/PDF link could be verified on the Neso
Academy site (the course page HTML contains no .ppt/.pdf links — the
chapters are locked behind Neso Fuel). Every Neso lesson therefore links the
Neso DBMS course page itself as its slides/notes resource
(`nesoacademy.org/cs/14-database-management-systems-dbms`); if Neso
publishes direct PPT links later, they can replace it per lesson.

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

## Pending lessons (74)

- Track A (9): Debugging basics; Design patterns intro; Normalization
  (1NF–3NF); Indexing; Query optimization; Sockets programming; Wireshark
  basics; Bash scripting; Timed problem practice. (DBMS lab work is now
  covered — Neso MySQL Practicals.)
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
