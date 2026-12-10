// Generates src/data/lessonVideos.ts from research/videos-*.json
// (real YouTube search results only — never invents a video ID).
// Usage: node scripts/generate-lesson-videos.mjs
//
// A lesson may have MANY videos: the first entry for a lesson key is the
// primary video; every further entry for the same key becomes an
// `extraVideos` item (same shape, playable in-app one after another).
// `resources` arrays on entries are merged (deduped by URL) onto the lesson.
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
  if (!byKey.has(key)) byKey.set(key, { primary: e, extras: [], resources: [] })
  else byKey.get(key).extras.push(e)
  const slot = byKey.get(key)
  for (const r of e.resources ?? []) {
    if (r?.url && !slot.resources.some((x) => x.url === r.url)) slot.resources.push(r)
  }
}
const pending = allLessons.filter((l) => !byKey.has(l.key)).map((l) => l.key)

// YouTube SEARCH links for pending lessons only — never a video ID, never
// counted as covered. Query = "<Course title> <Lesson title> full lecture
// tutorial". A search link is a way to look for a lecture, not a video.
const searchLinks = {}
for (const l of allLessons.filter((x) => !byKey.has(x.key))) {
  const course = ALL_COURSES.find((c) => c.id === l.courseId)
  const query = `${course.title} ${l.lesson} full lecture tutorial`
  searchLinks[l.key] = {
    title: `Search on YouTube: ${l.lesson}`,
    url: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
    kind: 'youtube-search',
  }
}

const esc = (s) => JSON.stringify(s ?? '')
const entryLines = (e, courseId, key) =>
  `{ lessonId: ${esc(key)}, courseId: ${esc(courseId)}, youtubeId: ${esc(e.youtube_id)}, channel: ${esc(e.channel || 'unknown')}, title: ${esc(e.title)}, duration: ${esc(e.duration ?? null)}, whyBest: ${esc(e.why_best)} }`
const lines = []
lines.push('// DS Journey OS — lesson videos (GENERATED from research/videos-*.json — do not hand-edit)')
lines.push('// Every youtube_id here was copied from a real YouTube search result.')
lines.push('// Lessons with no verified video are listed in VIDEO_PENDING — never faked.')
lines.push('// For those lessons, VIDEO_SEARCH_LINKS holds a YouTube search link only')
lines.push('// (kind "youtube-search") — a search page, not a video, never counted covered.')
lines.push('// A lesson can have MANY videos: the first is the primary; the rest are')
lines.push('// extraVideos, shown and playable in-app one after another.')
lines.push(`// Coverage: ${byKey.size}/${allLessons.length} lessons have a verified video.`)
lines.push('')
lines.push('export interface LessonVideoResource {')
lines.push('  title: string')
lines.push('  url: string')
lines.push('  kind: string')
lines.push('}')
lines.push('')
lines.push('export interface LessonVideo {')
lines.push('  lessonId: string // "COURSE-ID|Topic"')
lines.push('  courseId: string')
lines.push('  youtubeId: string')
lines.push('  channel: string')
lines.push('  title: string')
lines.push('  duration?: string | null')
lines.push('  whyBest: string')
lines.push('  extraVideos?: LessonVideo[]')
lines.push('  resources?: LessonVideoResource[]')
lines.push('}')
lines.push('')
lines.push('export const LESSON_VIDEOS: Record<string, LessonVideo> = {')
for (const [key, slot] of [...byKey.entries()].sort()) {
  const courseId = key.split('|')[0]
  const extras = slot.extras.map((e) => entryLines(e, courseId, key)).join(', ')
  const resources = slot.resources.map((r) => `{ title: ${esc(r.title)}, url: ${esc(r.url)}, kind: ${esc(r.kind ?? 'link')} }`).join(', ')
  lines.push(`  ${esc(key)}: { lessonId: ${esc(key)}, courseId: ${esc(courseId)}, youtubeId: ${esc(slot.primary.youtube_id)}, channel: ${esc(slot.primary.channel || 'unknown')}, title: ${esc(slot.primary.title)}, duration: ${esc(slot.primary.duration ?? null)}, whyBest: ${esc(slot.primary.why_best)}${extras ? `, extraVideos: [${extras}]` : ''}${resources ? `, resources: [${resources}]` : ''} },`)
}
lines.push('}')
lines.push('')
lines.push('export const VIDEO_PENDING: string[] = [')
for (const k of pending) lines.push(`  ${esc(k)},`)
lines.push(']')
lines.push('')
lines.push(`export const VIDEO_COVERAGE = { covered: ${byKey.size}, total: ${allLessons.length}, pending: ${pending.length} }`)
lines.push('')
lines.push('// YouTube SEARCH links for lessons with no verified video (GENERATED).')
lines.push('// These are search-result pages, NOT videos: they never count as covered,')
lines.push('// never play in-app, and exist only so a pending lesson still offers a')
lines.push('// one-click way to look for a lecture. kind is "youtube-search" on purpose.')
lines.push('export const VIDEO_SEARCH_LINKS: Record<string, LessonVideoResource> = {')
for (const [key, r] of Object.entries(searchLinks).sort()) {
  lines.push(`  ${esc(key)}: { title: ${esc(r.title)}, url: ${esc(r.url)}, kind: ${esc(r.kind)} },`)
}
lines.push('}')
lines.push('')
lines.push('export function searchLinkForLesson(courseId: string, lesson: string): LessonVideoResource | undefined {')
lines.push('  return VIDEO_SEARCH_LINKS[`${courseId}|${lesson}`]')
lines.push('}')
lines.push('')
lines.push('export function videoForLesson(courseId: string, lesson: string): LessonVideo | undefined {')
lines.push('  return LESSON_VIDEOS[`${courseId}|${lesson}`]')
lines.push('}')
lines.push('')
lines.push('export function allVideosForLesson(courseId: string, lesson: string): LessonVideo[] {')
lines.push('  const v = videoForLesson(courseId, lesson)')
lines.push('  return v ? [v, ...(v.extraVideos ?? [])] : []')
lines.push('}')
writeFileSync('src/data/lessonVideos.ts', lines.join('\n') + '\n')
const extraCount = [...byKey.values()].reduce((n, s) => n + s.extras.length, 0)
console.log(`covered=${byKey.size} total=${allLessons.length} pending=${pending.length} unknownKeys=${unknown.length} extraVideos=${extraCount}`)
if (unknown.length) console.log('UNKNOWN KEYS (skipped):', unknown.join(', '))
console.log('PENDING:', pending.join(', '))
