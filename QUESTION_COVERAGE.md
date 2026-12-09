# Question Bank Coverage — DS Journey OS

Verified by `node scripts/generate-questions.mjs` (2026-12-10).

## Totals

- **Total questions: 3,264**
- **Lessons covered: 816 / 816 — 0 gaps.** Every lesson has exactly 4 questions.
- By type: **MCQ 1,632 · short 816 · long 641 · practical 175** (one practical per
  course — the last lesson of each course).

## How questions are made (honest design note)

A hand-written 3,264-question bank is not achievable in one night, so the bank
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
totalQuestions=3264
byType={"mcq":1632,"short":816,"long":641,"practical":175}
lessons=816 covered=816 gaps=0
No gaps: every lesson has >= 4 questions.
```

Grading helpers in `src/lib/exam.ts`: `gradeMcq`, `gradeShort` (keyword
fraction), `gradeExam` (with −0.25 negative marking on MCQ when the exam
requests it), `buildLessonQuiz` / `buildCourseExam` / `buildTrackMock`.
