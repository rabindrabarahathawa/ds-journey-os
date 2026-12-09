# AI + Design Report — DS Journey OS (2026-12-10)

## 1. Dashboard redesign — simple first, stylish second

`src/pages/Dashboard.tsx` was rewritten around one question: **what do I do next?**

- **Greeting** (time-aware) + one line of strategy: DS foundation, AI Engineering specialization.
- **At-a-glance strip** (one quiet line, no chart wall): focus today vs daily target, focus streak (consecutive days with a focus session, computed from real records), overall % + evidence-mastered count, and a link to full Analytics.
- **Today — 3 things only:** (1) Learn — next incomplete lesson by priority order, (2) Revise — flashcards due today (or "you're clear"), (3) Do — top open task by priority then due date. Each has one action button.
- **One big "Continue learning" card** with course progress bar.
- **Four quick actions max:** Start focus, Plan today, Revision, New note.
- Everything detailed (charts, weekly stats, priority list, career timeline) moved out of the Dashboard — it already lives on Analytics / Career / Curriculum. No features were removed, only presentation was simplified.
- All numbers come from real records; empty states say so plainly ("No open tasks", "Nothing due for revision today", "Ready to start?").

## 2. Logo + PWA branding

- **New logo** — `src/assets/logo.svg`: indigo rounded square (`#2f54eb`), white "DS" monogram, rising journey-path line with an endpoint dot. Used in the Layout sidebar and mobile top bar, and in Settings (sign-in card).
- **Favicon** — `public/favicon.svg` replaced with the new logo (was a generic Vite placeholder).
- **PWA icons** — generated from the logo with a local script (no external downloads):
  - `public/icons/icon-192.png` (192×192)
  - `public/icons/icon-512.png` (512×512)
  - `public/icons/icon-512-maskable.png` (512×512, full-bleed for maskable)
- **Manifest** — `public/manifest.webmanifest`: name "DS Journey OS", short_name "DS Journey", theme/background colours matching the app (`#2f54eb` / `#faf9f7`), description, categories (education, productivity), all four icons listed.
- **`index.html`** — references the manifest, `theme-color #2f54eb`, and `apple-touch-icon` (`/icons/icon-192.png`).
- **`public/sw.js`** — app-shell cache list now includes the PWA icons.

## 3. Gemini AI Assistant (server-side only)

- **Edge Function** — `supabase/functions/ai-assistant/index.ts` now supports Google Gemini first:
  - Reads `GEMINI_API_KEY` from `Deno.env` (server secret only).
  - Calls `generativelanguage.googleapis.com/v1beta/models/<model>:generateContent`, model `gemini-2.0-flash`, falling back to `gemini-1.5-flash` if the first is unavailable on the key.
  - Sends the user's prompt + their real learning context (weak topics, next course, overdue tasks, revision due) passed from the frontend.
  - Returns `{ answer, source: 'ai', model }`. OpenAI / Anthropic keys remain supported as fallbacks, in that order.
  - **If no key is set, it returns HTTP 503** with a clear "AI not configured" message. The frontend shows that and falls back to labelled local suggestions — it never fakes an AI reply.
- **Frontend** — `src/pages/Assistant.tsx`: Gemini answers are labelled "Gemini answer · gemini-2.0-flash" (other providers show their model name); local answers stay labelled "Local suggestion — not AI". The not-configured card now names the Gemini secret step. `src/lib/supabase.ts` needed no change — the assistant already calls the Edge Function, so the key never touches the browser.

## 4. How to enable Gemini (owner does this — key is NOT in this repo)

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set GEMINI_API_KEY=<your-gemini-api-key>
supabase functions deploy ai-assistant
```

Then redeploy the site (push to `main` → Cloudflare Pages auto-deploys). The key must never be committed to Git, put in `.env`, or pasted into frontend code. `.env.example` lists `GEMINI_API_KEY=your-gemini-api-key-here` as a placeholder only.

## 5. Verification (2026-12-10)

- `npm run build` — **passes** (tsc + Vite, ~2.6s; only the pre-existing >500 kB chunk-size warning).
- Manifest parses; `dist/index.html` references the manifest, theme-color, and apple-touch-icon.
- **Key check — zero hits.** Grep of the whole repo (excluding `node_modules/`, `dist/`, `.git`) for the supplied Gemini key fragment: **0 hits**. Grep of `dist/` for the same fragment: **0 hits**. Every `GEMINI_API_KEY=` occurrence in the repo is a placeholder (`<your-gemini-api-key>` / `your-gemini-api-key-here`) in docs, `.env.example`, or code comments — no real value anywhere.
- The Gemini key was supplied in chat only; it was never written to any file, commit, or env file in this repo.

## 6. Files changed (uncommitted — parent pushes after verifying)

- `src/pages/Dashboard.tsx` (rewritten), `src/components/Layout.tsx` (logo), `src/pages/Settings.tsx` (logo + Gemini step)
- `src/assets/logo.svg` (new), `public/favicon.svg` (replaced), `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/icon-512-maskable.png` (new)
- `public/manifest.webmanifest`, `index.html`, `public/sw.js`
- `supabase/functions/ai-assistant/index.ts` (Gemini support), `src/pages/Assistant.tsx` (model labels)
- `.env.example`, `DEPLOY.md` (Step 7), `README.md` (Gemini docs)
- `AI_AND_DESIGN_REPORT.md` (this file)
