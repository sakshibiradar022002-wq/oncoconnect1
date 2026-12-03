import { Hono } from 'hono'

import { appOrigin, authMode, currentUser, getAuth, requireUser } from './auth'
import { requireDb } from './db'
import type { AppContext, Env } from './env'
import { account } from './routes/account'
import { books } from './routes/books'
import { decks } from './routes/decks'
import { study } from './routes/study'

const app = new Hono<AppContext>()

app.get('/api/auth/status', (c) => {
  c.header('Cache-Control', 'private, no-store')
  return c.json({ mode: authMode(c.env, c.req.raw), database: Boolean(c.env.DB), files: Boolean(c.env.FILES) })
})
app.get('/api/health', (c) => c.json({ ok: true }))

const api = new Hono<AppContext>()
api.use('*', requireUser, requireDb)
api.route('/', account)
api.route('/books', books)
api.route('/decks', decks)
api.route('/study', study)
// Server-side text-to-speech proxy (Korean). Used as a fallback when the
// browser has no Korean voice for the Web Speech API.
app.get('/api/tts', async (c) => {
  const request = c.req.raw
  // Guard against cross-site triggering of the proxy (GETs skip requireUser's
  // same-origin check). Only block when an Origin header is present and mismatches.
  const origin = appOrigin(c.env, request)
  const requestOrigin = request.headers.get('origin')
  if (origin && requestOrigin && requestOrigin !== origin) {
    return c.json({ error: 'Cross-origin request refused.' }, 403)
  }
  const user = await currentUser(c.env, request)
  if (!user) return c.json({ error: 'Sign in required.' }, 401)
  const text = (c.req.query('text') ?? '').trim()
  if (!text) return c.json({ error: 'Missing text.' }, 400)
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=ko&client=gtx&ttsspeed=1&q=${encodeURIComponent(text.slice(0, 200))}`
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        Referer: 'https://translate.google.com/',
      },
    })
    if (!res.ok) return c.json({ error: 'TTS unavailable.' }, 502)
    const buf = await res.arrayBuffer()
    c.header('Content-Type', res.headers.get('content-type') || 'audio/mpeg')
    c.header('Cache-Control', 'private, max-age=86400')
    return c.body(buf)
  } catch {
    return c.json({ error: 'TTS unavailable.' }, 502)
  }
})

app.route('/api', api)

app.onError((error, c) => {
  console.error(error)
  return c.json({ error: 'Something went wrong.' }, 500)
})
app.notFound((c) => (c.req.path.startsWith('/api/') ? c.json({ error: 'Not found.' }, 404) : c.env.ASSETS.fetch(c.req.raw)))

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    // Sign in with Freebuff owns /auth/freebuff/* and keeps sessions fresh.
    // Without a client ID the app falls back to the loopback development user.
    const auth = getAuth(env)
    const handler = (req: Request) => Promise.resolve(app.fetch(req, env, ctx))
    return auth ? auth.wrap(handler)(request) : handler(request)
  },
}
