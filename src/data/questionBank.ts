// DS Journey OS — question bank (GENERATED deterministically, not hand-listed).
// Questions are built on demand from each lesson's real topic, course and
// objectives by src/lib/exam.ts (questionsForLesson), using the verified
// definitions in src/data/questionDefinitions.ts. That is why this file stays
// small: 974 lessons x 4 questions = 3,896 questions, identical every run,
// with no 1.3 MB data file in the bundle. Coverage is 100% by construction —
// see QUESTION_COVERAGE.md. Regenerate/verify with:
//   node scripts/generate-questions.mjs
export {
  QUESTION_BANK, QUESTION_COVERAGE, questionsForLesson, questionsForCourse,
  questionsForTrack, buildLessonQuiz, buildCourseExam, buildTrackMock,
  gradeExam, gradeMcq, gradeShort,
} from '../lib/exam'
export type { BankQuestion, QuestionType, ExamSpec } from '../lib/exam'
