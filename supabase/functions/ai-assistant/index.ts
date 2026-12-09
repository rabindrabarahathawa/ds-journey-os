// DS Journey OS — Supabase Edge Function: ai-assistant
// POST { question, level, context } -> { answer, source: 'ai', model }
// The API key lives ONLY in server secrets, e.g.:
//   supabase secrets set GEMINI_API_KEY=<your Gemini API key>
//   supabase functions deploy ai-assistant
// The key is NEVER sent to, stored in, or bundled with the browser.
// Priority: GEMINI_API_KEY, then OPENAI_API_KEY, then ANTHROPIC_API_KEY.
// If no key is configured the function returns 503 and the frontend falls
// back to clearly-labelled local suggestions — it never fabricates an AI answer.
// Requires: supabase-js v2 (Deno) — see import below.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.5-flash', 'gemini-3-flash-preview', 'gemma-4-26b-a4b-it', 'gemma-4-31b-it', 'gemini-flash-latest']

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
}

async function callGemini(key: string, system: string, question: string): Promise<{ answer: string; model: string }> {
  const prompt = `${system}\n\nQuestion: ${question}`
  let lastStatus = 0
  for (const model of GEMINI_MODELS) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1200 },
        }),
      },
    )
    lastStatus = res.status
    if (res.status === 404 || res.status === 400 || res.status === 429 || res.status === 503) continue // model unavailable / overloaded on this key — try the next one
    if (!res.ok) throw new Error(`Gemini error: ${res.status}`)
    const data = await res.json() as {
      candidates?: { content?: { parts?: { text?: string }[] } }[]
    }
    const answer = data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? ''
    if (!answer) throw new Error('Empty answer from Gemini')
    return { answer, model }
  }
  throw new Error(`Gemini error: ${lastStatus}`)
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const { question, level, context } = await req.json() as {
      question: string; level?: string; context?: Record<string, unknown>
    }
    if (!question || typeof question !== 'string') {
      return json({ error: 'question is required' }, 400)
    }
    const geminiKey = Deno.env.get('GEMINI_API_KEY')
    const openaiKey = Deno.env.get('OPENAI_API_KEY')
    const anthropicKey = Deno.env.get('ANTHROPIC_API_KEY')
    if (!geminiKey && !openaiKey && !anthropicKey) {
      return json({
        error: 'AI not configured: no server-side API key set. Set GEMINI_API_KEY as an Edge Function secret (supabase secrets set GEMINI_API_KEY=...), then redeploy the ai-assistant function.',
      }, 503)
    }
    const system = `You are a Data Science / AI Engineering tutor for a BSc CS (Data Science) student at Galgotias University. Strategy: Data Science is the foundation, AI Engineering is the specialization. Explain at ${level ?? 'beginner'} level. Give examples and practice problems, explain step by step, and help with projects WITHOUT doing all the work. Never claim the student has mastered something. Use this real learning context: ${JSON.stringify(context ?? {})}.`
    let result: { answer: string; model: string }
    if (geminiKey) {
      result = await callGemini(geminiKey, system, question)
    } else if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${openaiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-4o-mini', messages: [{ role: 'system', content: system }, { role: 'user', content: question }], temperature: 0.4, max_tokens: 1200 }),
      })
      if (!res.ok) throw new Error(`OpenAI error: ${res.status}`)
      const data = await res.json() as { choices?: { message?: { content?: string } }[] }
      const answer = data.choices?.[0]?.message?.content ?? ''
      if (!answer) throw new Error('Empty answer from provider')
      result = { answer, model: 'gpt-4o-mini' }
    } else {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'x-api-key': anthropicKey as string, 'anthropic-version': '2023-06-01', 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: 'claude-3-5-haiku-latest', max_tokens: 1200, system, messages: [{ role: 'user', content: question }] }),
      })
      if (!res.ok) throw new Error(`Anthropic error: ${res.status}`)
      const data = await res.json() as { content?: { text?: string }[] }
      const answer = data.content?.map((c) => c.text ?? '').join('') ?? ''
      if (!answer) throw new Error('Empty answer from provider')
      result = { answer, model: 'claude-3-5-haiku-latest' }
    }
    return json({ answer: result.answer, source: 'ai', model: result.model })
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Unknown error'
    return json({ error: message }, 500)
  }
})
