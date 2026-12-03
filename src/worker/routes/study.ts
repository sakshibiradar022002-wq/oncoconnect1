import { Hono } from 'hono'

import { privateJson } from '../auth'
import { id, now } from '../db'
import type { AppContext } from '../env'

export const study = new Hono<AppContext>()

const PROMPT_VERSION = 'v2'
const DEFAULT_BASE_URL = 'https://freebuff.com/api/v1/paid'
const DEFAULT_MODEL = 'gpt-4o-mini'

interface GenerateBody {
  file?: string
  page?: number
  text?: string
  types?: string[]
}

const ALLOWED_TYPES = new Set(['flashcards', 'quiz', 'mindmap', 'cheatsheet'])

study.get('/', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const file = (c.req.query('file') ?? '').trim()
  const page = Number(c.req.query('page'))
  if (!file || !Number.isInteger(page) || page < 1) {
    return c.json({ error: 'file and page are required.' }, 400)
  }
  const items: Record<string, unknown> = {}
  for (const type of ALLOWED_TYPES) {
    const row = await db
      .prepare('SELECT payload FROM study_items WHERE owner_sub = ? AND book_file = ? AND page = ? AND type = ? AND prompt_version = ?')
      .bind(owner, file, page, type, PROMPT_VERSION)
      .first<{ payload: string }>()
    if (row?.payload) {
      try { items[type] = JSON.parse(row.payload) } catch { /* skip */ }
    }
  }
  return privateJson(c, { items, cached: Object.keys(items).length > 0 })
})

study.post('/generate', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const body = (await c.req.json<GenerateBody>().catch(() => ({}))) as GenerateBody

  const file = typeof body.file === 'string' ? body.file.trim() : ''
  const page = Number(body.page)
  const text = typeof body.text === 'string' ? body.text.trim() : ''
  const types = Array.isArray(body.types) ? body.types.filter((t) => ALLOWED_TYPES.has(t)) : [...ALLOWED_TYPES]

  if (!file || !Number.isInteger(page) || page < 1 || !text) {
    return c.json({ error: 'file, page and text are required.' }, 400)
  }
  if (types.length === 0) return c.json({ error: 'No valid types.' }, 400)

  const apiKey = c.env.OPENAI_API_KEY
  if (!apiKey) {
    return c.json({
      error: 'ai_not_configured',
      message: 'Set OPENAI_API_KEY to enable AI study generation.',
    }, 503)
  }

  // Check cache first.
  const cached: Record<string, unknown> = {}
  const missing: string[] = []
  for (const type of types) {
    const row = await db
      .prepare('SELECT payload FROM study_items WHERE owner_sub = ? AND book_file = ? AND page = ? AND type = ? AND prompt_version = ?')
      .bind(owner, file, page, type, PROMPT_VERSION)
      .first<{ payload: string }>()
    if (row?.payload) {
      try { cached[type] = JSON.parse(row.payload) } catch { missing.push(type) }
    } else {
      missing.push(type)
    }
  }

  if (missing.length === 0) {
    return privateJson(c, { items: cached, cached: true })
  }

  const baseUrl = (c.env as unknown as Record<string, string | undefined>).OPENAI_BASE_URL || DEFAULT_BASE_URL
  const model = (c.env as unknown as Record<string, string | undefined>).OPENAI_MODEL || DEFAULT_MODEL

  const system = 'You create study materials for an English-speaking learner of Korean. Explanations, questions, answers, and descriptions must be in clear English. Korean words may appear as the term being studied, but every definition, option, explanation, and summary must be English. Return ONLY valid JSON. No markdown.'
  const userPrompt = `Page text:\n${text.slice(0, 12000)}\n\nGenerate only these keys: ${missing.join(', ')}.\n` +
    'flashcards: array of {term, definition} where term is the Korean word/phrase and definition is in English (5-12 items).\n' +
    'quiz: array of {question, options:[4 strings], answerIndex:number, explanation} in English (4-8 items).\n' +
    'mindmap: {title, children:[{label, children?}]} in English.\n' +
    'cheatsheet: {title, items:[string]} (6-12 short English items).\n' +
    'Return a JSON object with exactly the requested keys.'

  let generated: Record<string, unknown> = {}
  try {
    const requestBody = JSON.stringify({
      model,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    })
    // Transient provider errors (high demand / rate limits) are retried with backoff.
    const MAX_ATTEMPTS = 4
    let res: Response | undefined
    let lastErrText = ''
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${apiKey}`,
          'content-type': 'application/json',
        },
        body: requestBody,
      })
      if (res.ok) break
      lastErrText = await res.text().catch(() => '')
      const transient = res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504
      if (!transient || attempt === MAX_ATTEMPTS - 1) {
        return c.json({ error: 'ai_request_failed', message: `AI request failed (${res.status}). ${lastErrText.slice(0, 200)}` }, 502)
      }
      // Backoff: 1s, 2s, 4s
      await new Promise((r) => setTimeout(r, 1000 * Math.pow(2, attempt)))
    }
    if (!res || !res.ok) {
      return c.json({ error: 'ai_request_failed', message: `AI request failed. ${lastErrText.slice(0, 200)}` }, 502)
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] }
    const rawContent = data.choices?.[0]?.message?.content ?? '{}'
    // Some OpenAI-compatible providers (incl. Gemini) may wrap JSON in markdown fences.
    const cleaned = rawContent.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim()
    let parsed: unknown
    try {
      parsed = JSON.parse(cleaned)
    } catch {
      // Fall back to extracting the first JSON object/array in the text.
      const match = cleaned.match(/[\[{][\s\S]*[\]}]/)
      if (!match) throw new Error('AI response was not valid JSON.')
      parsed = JSON.parse(match[0])
    }
    generated = (parsed && typeof parsed === 'object' ? parsed : {}) as Record<string, unknown>
  } catch (e) {
    return c.json({ error: 'ai_parse_failed', message: e instanceof Error ? e.message : 'Failed to parse AI response.' }, 502)
  }

  const t = now()
  const items: Record<string, unknown> = { ...cached }
  for (const type of missing) {
    const value = generated[type]
    if (value === undefined) continue
    items[type] = value
    const itemId = id()
    await db
      .prepare('INSERT INTO study_items (id, owner_sub, book_file, page, type, payload, prompt_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(itemId, owner, file, page, type, JSON.stringify(value), PROMPT_VERSION, t)
      .run()
  }

  return privateJson(c, { items, cached: false })
})
