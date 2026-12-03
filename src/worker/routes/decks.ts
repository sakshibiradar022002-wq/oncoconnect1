import { Hono } from 'hono'

import { privateJson } from '../auth'
import { CARD_SELECT, DECK_SELECT, id, mapCard, mapDeck, mapSession, now } from '../db'
import type { AppContext } from '../env'
import { seedBank } from '../seed'
import type { SessionResult, StudyMode } from '../../shared/types'

export const decks = new Hono<AppContext>()

const MODES = new Set<StudyMode>(['flashcards', 'learn', 'match'])
const DAY = 86_400_000

decks.get('/', async (c) => {
  const rows = await c.get('db').prepare(`${DECK_SELECT} WHERE d.owner_sub = ? ORDER BY d.level ASC, d.unit ASC`).bind(now(), c.get('user').sub).all()
  return privateJson(c, { items: (rows.results as Record<string, unknown>[]).map(mapDeck) })
})

// Due cards the user has already seen, regardless of unit locks.
decks.get('/review/due', async (c) => {
  const rows = await c
    .get('db')
    .prepare(
      `SELECT c.*, d.title AS deck_title, d.hue AS deck_hue, d.level AS deck_level, d.unit AS deck_unit,
        p.correct, p.incorrect, p.streak, p.mastery, p.next_due, p.last_seen
       FROM cards c
       JOIN card_progress p ON p.card_id = c.id
       JOIN decks d ON d.id = c.deck_id
       WHERE c.owner_sub = ? AND p.owner_sub = ? AND p.next_due <= ?
       ORDER BY p.next_due ASC LIMIT 120`,
    )
    .bind(c.get('user').sub, c.get('user').sub, now())
    .all<Record<string, unknown>>()
  return privateJson(c, {
    items: rows.results.map((r) => ({
      ...mapCard(r),
      deckTitle: String(r.deck_title),
      deckHue: Number(r.deck_hue),
      level: Number(r.deck_level),
      unit: Number(r.deck_unit),
    })),
  })
})

decks.post('/banks/:bankId', async (c) => {
  const deckId = await seedBank(c.get('db'), c.get('user').sub, c.req.param('bankId'))
  if (!deckId) return c.json({ error: 'Unknown word bank.' }, 404)
  return privateJson(c, { deckId })
})

decks.get('/:id', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const deckId = c.req.param('id')
  const [deck, cards, sessions] = await db.batch([
    db.prepare(`${DECK_SELECT} WHERE d.owner_sub = ? AND d.id = ?`).bind(now(), owner, deckId),
    db.prepare(`${CARD_SELECT} WHERE c.owner_sub = ? AND c.deck_id = ? ORDER BY c.position ASC, c.created_at ASC`).bind(owner, deckId),
    db.prepare(`SELECT * FROM sessions WHERE owner_sub = ? AND deck_id = ? ORDER BY created_at DESC LIMIT 10`).bind(owner, deckId),
  ])
  if (!deck.results[0]) return c.json({ error: 'Not found.' }, 404)
  return privateJson(c, {
    deck: mapDeck(deck.results[0] as Record<string, unknown>),
    cards: (cards.results as Record<string, unknown>[]).map(mapCard),
    sessions: (sessions.results as Record<string, unknown>[]).map(mapSession),
  })
})

decks.post('/:id/sessions', async (c) => {
  const db = c.get('db')
  const owner = c.get('user').sub
  const deckId = c.req.param('id')
  const input = await c.req.json<{ mode?: StudyMode; results?: SessionResult[]; durationMs?: number }>()
  if (!input.mode || !MODES.has(input.mode)) return c.json({ error: 'Unknown study mode.' }, 400)
  const results = (input.results ?? []).filter((r) => typeof r.cardId === 'string' && typeof r.correct === 'boolean').slice(0, 500)
  if (results.length === 0) return c.json({ error: 'Nothing to record.' }, 400)
  const deck = await db.prepare(`SELECT id FROM decks WHERE owner_sub = ? AND id = ?`).bind(owner, deckId).first()
  if (!deck) return c.json({ error: 'Not found.' }, 404)

  const ids = [...new Set(results.map((r) => r.cardId))]
  const owned = await db
    .prepare(`SELECT c.id, p.correct, p.incorrect, p.streak, p.mastery FROM cards c LEFT JOIN card_progress p ON p.card_id = c.id WHERE c.owner_sub = ? AND c.deck_id = ? AND c.id IN (${ids.map(() => '?').join(',')})`)
    .bind(owner, deckId, ...ids)
    .all<{ id: string; correct: number | null; incorrect: number | null; streak: number | null; mastery: number | null }>()
  const byId = new Map(owned.results.map((r) => [r.id, r]))

  const t = now()
  const statements: D1PreparedStatement[] = []
  let score = 0
  for (const r of results) {
    const row = byId.get(r.cardId)
    if (!row) continue
    if (r.correct) score++
    const correct = Number(row.correct ?? 0) + (r.correct ? 1 : 0)
    const incorrect = Number(row.incorrect ?? 0) + (r.correct ? 0 : 1)
    const streak = r.correct ? Number(row.streak ?? 0) + 1 : 0
    const previous = Number(row.mastery ?? 0)
    const mastery = r.correct ? Math.min(100, previous + Math.max(10, Math.round((100 - previous) * 0.35))) : Math.max(0, Math.round(previous * 0.5))
    const interval = r.correct ? Math.min(30, Math.pow(2, streak)) * DAY : 0
    statements.push(
      db
        .prepare(
          `INSERT INTO card_progress (card_id, owner_sub, deck_id, correct, incorrect, streak, mastery, next_due, last_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(card_id) DO UPDATE SET correct = excluded.correct, incorrect = excluded.incorrect, streak = excluded.streak, mastery = excluded.mastery, next_due = excluded.next_due, last_seen = excluded.last_seen`,
        )
        .bind(r.cardId, owner, deckId, correct, incorrect, streak, mastery, t + interval, t),
    )
    byId.set(r.cardId, { id: r.cardId, correct, incorrect, streak, mastery })
  }
  const total = results.filter((r) => byId.has(r.cardId)).length
  const sessionId = id()
  statements.push(
    db
      .prepare(`INSERT INTO sessions (id, owner_sub, deck_id, mode, score, total, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(sessionId, owner, deckId, input.mode, score, total, Math.max(0, Math.min(24 * 60 * 60 * 1000, Math.round(Number.isFinite(Number(input.durationMs)) ? Number(input.durationMs) : 0))), t),
  )
  statements.push(db.prepare(`UPDATE decks SET last_studied_at = ?, updated_at = ? WHERE owner_sub = ? AND id = ?`).bind(t, t, owner, deckId))
  for (let i = 0; i < statements.length; i += 75) await db.batch(statements.slice(i, i + 75))
  return privateJson(c, { session: { id: sessionId, score, total, accuracy: total ? Math.round((score / total) * 100) : 0 } }, 201)
})
