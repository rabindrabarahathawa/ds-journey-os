# Video Coverage — DS Journey OS

Generated from `research/videos-*.json` via `scripts/generate-lesson-videos.mjs`.
Every `youtube_id` in `src/data/lessonVideos.ts` was copied from a real YouTube
search result. No ID was invented.

## Totals

- **Covered: 747 / 974 lessons (77%)**
- **Pending: 227 lessons** — no verified best video found yet. The app shows
  "Video pending" for these; a video is added only when one is verified.

## Advanced curriculum additions (2026-12-10)

22 new advanced courses (158 lessons) were added from a founder-supplied CSV
(`DS_Journey_Advanced_Curriculum_Additions.csv`). The CSV's `video_link` column
holds only YouTube **search** URLs and every row is marked "Needs human
curation" — so **no video ID was invented and none of these 158 lessons has a
video yet**. All 158 are honestly pending:

- Track A: A-16 Advanced DBMS & Distributed Databases (8), A-17 Advanced
  Computer Architecture (8), A-18 Cybersecurity & Secure Computing (7), A-19
  Distributed Systems Fundamentals (7)
- Track B: B-11 Bayesian Statistics & Probabilistic Modelling (7), B-12 Time
  Series Analysis & Forecasting (7), B-13 Causal Inference & Experimentation (7)
- Track C: C-18 Data Acquisition, APIs & Web Scraping (6)
- Track D: D-19 Recommender Systems (7), D-20 Anomaly Detection (6), D-21
  Reinforcement Learning (8)
- Track E: E-17 Generative Deep Learning (8), E-18 Graph Neural Networks (7)
- Track F: F-57 Model Context Protocol & AI Tool Ecosystems (7), F-58 Advanced
  RAG & Graph RAG (8), F-59 Multimodal & Real-Time Voice AI (7)
- Track G: G-14 Streaming Data Systems & Apache Flink (7), G-15 Data
  Governance, Contracts & Change Data Capture (7)
- Track H: H-17 Infrastructure as Code & Cloud Security (7)
- Track I: I-15 Alignment & Preference Optimization (8), I-16 Federated
  Learning & Privacy-Preserving ML (7), I-17 AI Safety, Red Teaming &
  Robustness (7)

All 158 lessons already have exam questions (4 each, 632 total) from the
deterministic question bank — only the videos are pending curation.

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

## Pending lessons (227)

From `VIDEO_PENDING` in `src/data/lessonVideos.ts` (generated 2026-12-10).
69 are the original pending lessons; 158 are the new advanced-course lessons
above, still awaiting human video curation.

- Track A (34): Debugging basics; Design patterns intro; Bash scripting;
  Timed problem practice; + all 30 lessons of A-16, A-17, A-18, A-19.
- Track B (41): Exponents and logarithms; Sequences and series; Sample spaces
  and events; Measures of centre/spread; Skewness and kurtosis; Outliers;
  Summary statistics in Python; Confidence intervals; t-tests, chi-square,
  ANOVA; Boolean algebra; Convex functions; Stochastic gradient descent;
  Learning rates and momentum; Constrained optimization; Lagrange multipliers;
  Regularisation maths; Bias–variance tradeoff; Kernel methods; Information
  theory basics; + all 21 lessons of B-11, B-12, B-13.
- Track C (6): all 6 lessons of C-18.
- Track D (22): Partial dependence; + all 21 lessons of D-19, D-20, D-21.
- Track E (16): TF vs PyTorch; + all 15 lessons of E-17, E-18.
- Track F (54): Logging and config; Caching and queues; State and sessions;
  Prompt versioning and testing; Licences; Updating and versioning; Access
  control; Cache invalidation; Queues and workers; Long-running AI jobs;
  Retries and idempotency; Job monitoring; Prompt compression; Cost
  dashboards; Graceful degradation; Reliability patterns; Running benchmarks;
  Benchmark limitations; Custom benchmarks; PII redaction; PII in prompts;
  Data retention; Regional regulations; Privacy-preserving design; Bias and
  fairness; Transparency; User consent; Responsible AI checklists; Model
  inventories; Risk assessment; Audit trails; Governance frameworks; + all 22
  lessons of F-57, F-58, F-59.
- Track G (15): Incident handling; + all 14 lessons of G-14, G-15.
- Track H (8): Comparing providers honestly; + all 7 lessons of H-17.
- Track I (31): Regularisation advances; Architecture search; Architecture
  papers; Fine-tuning papers; Hypotheses; Controls; Statistical rigour;
  System design interviews; Capstone design; + all 22 lessons of I-15, I-16,
  I-17.

## Method

- One best video per lesson where a good one exists, else per course-topic
  cluster (long authoritative course videos reused across the lessons they
  cover, with the covering section noted in `whyBest`).
- Ranked by channel authority, views, recency and relevance to the exact topic.
- Two non-English picks to revisit: F-51 benchmarks (Persian, English
  subtitles) and I-13 ablations (Hindi/Hinglish).
- Re-run the generator after any research update:
  `node scripts/generate-lesson-videos.mjs`
