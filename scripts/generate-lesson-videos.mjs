// Generates src/data/lessonVideos.ts from research/videos-*.json
// (real YouTube search results only — never invents a video ID).
// Usage: node scripts/generate-lesson-videos.mjs
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'fs'

await build({ entryPoints: ['src/data/curriculum.ts'], bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/curriculum.mjs', logLevel: 'silent' })
const { ALL_COURSES } = await import('/tmp/curriculum.mjs')

const allLessons = []
for (const c of ALL_COURSES) for (const t of c.topics) allLessons.push({ courseId: c.id, lesson: t, key: `${c.id}|${t}` })

const load = (p) => JSON.parse(readFileSync(p, 'utf8'))
const ab = load('research/videos-ab.json')
const cde = load('research/videos-cde.json')
const fghi = load('research/videos-fghi.json')
const fghiLessons = []
for (const e of fghi) for (const les of e.lessons) {
  fghiLessons.push({ lesson: `${e.course}|${les}`, youtube_id: e.youtube_id, channel: e.channel || 'unknown', title: e.title, duration: e.duration || null, why_best: e.why_best })
}
const raw = [...ab, ...cde, ...fghiLessons]

const byKey = new Map()
const unknown = []
const normalizeKey = (k) => {
  const [course, ...rest] = k.split('|')
  const base = course.split('-').slice(0, 2).join('-') // F-05-fallback -> F-05
  return `${base}|${rest.join('|')}`
}
for (const e of raw) {
  if (!e.youtube_id) continue
  const key = normalizeKey(e.lesson)
  if (!allLessons.some((l) => l.key === key)) { unknown.push(e.lesson); continue }
  if (!byKey.has(key)) byKey.set(key, { ...e, lesson: key })
}
const pending = allLessons.filter((l) => !byKey.has(l.key)).map((l) => l.key)

const esc = (s) => JSON.stringify(s ?? '')
const lines = []
lines.push('// DS Journey OS — lesson videos (GENERATED from research/videos-*.json — do not hand-edit)')
lines.push('// Every youtube_id here was copied from a real YouTube search result.')
lines.push('// Lessons with no verified video are listed in VIDEO_PENDING — never faked.')
lines.push(`// Coverage: ${byKey.size}/${allLessons.length} lessons have a verified video.`)
lines.push('')
lines.push('export interface LessonVideo {')
lines.push('  lessonId: string // "COURSE-ID|Topic"')
lines.push('  courseId: string')
lines.push('  youtubeId: string')
lines.push('  channel: string')
lines.push('  title: string')
lines.push('  duration?: string | null')
lines.push('  whyBest: string')
lines.push('}')
lines.push('')
lines.push('export const LESSON_VIDEOS: Record<string, LessonVideo> = {')
for (const [key, e] of [...byKey.entries()].sort()) {
  const courseId = key.split('|')[0]
  lines.push(`  ${esc(key)}: { lessonId: ${esc(key)}, courseId: ${esc(courseId)}, youtubeId: ${esc(e.youtube_id)}, channel: ${esc(e.channel || 'unknown')}, title: ${esc(e.title)}, duration: ${esc(e.duration ?? null)}, whyBest: ${esc(e.why_best)} },`)
}
lines.push('}')
lines.push('')
lines.push('export const VIDEO_PENDING: string[] = [')
for (const k of pending) lines.push(`  ${esc(k)},`)
lines.push(']')
lines.push('')
lines.push(`export const VIDEO_COVERAGE = { covered: ${byKey.size}, total: ${allLessons.length}, pending: ${pending.length} }`)
lines.push('')
lines.push('export function videoForLesson(courseId: string, lesson: string): LessonVideo | undefined {')
lines.push('  return LESSON_VIDEOS[`${courseId}|${lesson}`]')
lines.push('}')
writeFileSync('src/data/lessonVideos.ts', lines.join('\n') + '\n')
console.log(`covered=${byKey.size} total=${allLessons.length} pending=${pending.length} unknownKeys=${unknown.length}`)
if (unknown.length) console.log('UNKNOWN KEYS (skipped):', unknown.join(', '))
console.log('PENDING:', pending.join(', '))
