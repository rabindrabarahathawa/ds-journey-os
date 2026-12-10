# Question Bank Coverage — DS Journey OS

Verified by `node scripts/generate-questions.mjs` (2026-12-10).

## Totals

- **Total questions: 3,896**
- **Lessons covered: 974 / 974 — 0 gaps.** Every lesson has exactly 4 questions.
- By type: **MCQ 1,948 · short 974 · long 777 · practical 197** (one practical per
  course — the last lesson of each course).

## How questions are made (honest design note)

A hand-written 3,896-question bank is not achievable in one night, so the bank
is **generated deterministically** by `src/lib/exam.ts` (`questionsForLesson`)
from each lesson's real topic, course title, objectives and track:

- **MCQ 1 — concept:** correct answer is a verified definition from
  `src/data/questionDefinitions.ts` (95 core topics, each a checkable textbook
  fact) or, for other topics, a true statement about the mastery rules;
  distractors are definitions of sibling topics or statements that are false
  by the app's own rules. Same lesson → same questions, every run.
- **MCQ 2 — course structure:** which topic belongs to the same course.
- **Short (3 marks):** explain in your own words; auto-checked by keyword
  match against keywords from the topic + course.
- **Long (5 marks) / Practical (10 marks):** detailed explanation or a
  hands-on build, marked with a written rubric (self-check in the exam review).

This is a real, usable bank — but it is **generated**, not hand-written by a
teacher. The definitions file is the place to improve quality over time: add a
definition for a topic and its MCQ 1 becomes a real concept question.

## Verification

```
$ node scripts/generate-questions.mjs
totalQuestions=3896
byType={"mcq":1948,"short":974,"long":777,"practical":197}
lessons=974 covered=974 gaps=0
No gaps: every lesson has >= 4 questions.
```

Grading helpers in `src/lib/exam.ts`: `gradeMcq`, `gradeShort` (keyword
fraction), `gradeExam` (with −0.25 negative marking on MCQ when the exam
requests it), `buildLessonQuiz` / `buildCourseExam` / `buildTrackMock`.
