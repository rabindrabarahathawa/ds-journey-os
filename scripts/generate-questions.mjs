// Verifies the question bank: every lesson gets >= 4 questions.
// Usage: node scripts/generate-questions.mjs
import { build } from 'esbuild'
await build({ entryPoints: ['src/lib/exam.ts'], bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/exam.mjs', logLevel: 'silent' })
const m = await import('/tmp/exam.mjs')
const { QUESTION_BANK, QUESTION_COVERAGE } = m
const { ALL_COURSES } = await import('/tmp/curriculum.mjs').catch(async () => {
  await build({ entryPoints: ['src/data/curriculum.ts'], bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/curriculum.mjs', logLevel: 'silent' })
  return import('/tmp/curriculum.mjs')
})
const perLesson = {}
for (const q of QUESTION_BANK) perLesson[q.lessonId] = (perLesson[q.lessonId] || 0) + 1
const gaps = []
for (const c of ALL_COURSES) for (const t of c.topics) {
  const k = `${c.id}|${t}`
  if ((perLesson[k] || 0) < 4) gaps.push(`${k} (${perLesson[k] || 0})`)
}
console.log(`totalQuestions=${QUESTION_BANK.length}`)
console.log(`byType=${JSON.stringify(QUESTION_COVERAGE.byType)}`)
console.log(`lessons=${QUESTION_COVERAGE.totalLessons} covered=${QUESTION_COVERAGE.lessonsWithQuestions} gaps=${gaps.length}`)
if (gaps.length) console.log('GAPS:', gaps.join(', '))
else console.log('No gaps: every lesson has >= 4 questions.')
