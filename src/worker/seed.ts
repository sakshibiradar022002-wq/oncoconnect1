import { COURSE, WORD_BANKS, levelHue } from '../shared/curriculum'
import { id } from './db'

export async function seedUser(db: D1Database, owner: string) {
  const t = Date.now()
  const statements: D1PreparedStatement[] = []

  COURSE.forEach(({ level, index, number }, unitIndex) => {
    const deckId = id()
    const deck = level.units[index]
    const hue = levelHue(level.level)
    const content = JSON.stringify({ goal: deck.goal, grammar: deck.grammar, dialogue: deck.dialogue ?? null })
    statements.push(
      db
        .prepare(`INSERT INTO decks (id, owner_sub, title, description, level, unit, content, hue, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(deckId, owner, deck.title, deck.goal, level.level, number, content, hue, t + unitIndex, t + unitIndex),
    )
    deck.vocabulary.forEach(([term, definition, frequency], ci) => {
      statements.push(
        db
          .prepare(`INSERT INTO cards (id, owner_sub, deck_id, term, definition, frequency, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
          .bind(id(), owner, deckId, term, definition, frequency ?? null, ci, t + unitIndex * 100 + ci),
      )
    })
  })

  statements.push(db.prepare(`UPDATE users SET seeded_at = ? WHERE owner_sub = ?`).bind(t, owner))

  for (let i = 0; i < statements.length; i += 75) await db.batch(statements.slice(i, i + 75))
}

/**
 * Materialise one vocabulary bank as a normal deck. Banks are seeded on first
 * use rather than at sign-up: each bank is a single D1 batch, so opening one
 * stays inside the per-request query limit even on the free plan.
 */
export async function seedBank(db: D1Database, owner: string, bankId: string): Promise<string | null> {
  const bank = WORD_BANKS.find((b) => b.id === bankId)
  if (!bank) return null
  const existing = await db.prepare(`SELECT id FROM decks WHERE owner_sub = ? AND bank = ?`).bind(owner, bankId).first<{ id: string }>()
  if (existing) return existing.id

  const deckId = id()
  const t = Date.now()
  const content = JSON.stringify({ goal: bank.description, grammar: [], dialogue: null })
  const statements: D1PreparedStatement[] = [
    db
      .prepare(`INSERT INTO decks (id, owner_sub, title, description, level, unit, bank, content, hue, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .bind(deckId, owner, bank.title, bank.description, 0, 0, bank.id, content, bank.hue, t, t),
  ]
  bank.words.forEach(([term, definition, frequency], ci) => {
    statements.push(
      db
        .prepare(`INSERT INTO cards (id, owner_sub, deck_id, term, definition, frequency, position, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(id(), owner, deckId, term, definition, frequency ?? null, ci, t + ci),
    )
  })
  for (let i = 0; i < statements.length; i += 100) await db.batch(statements.slice(i, i + 100))
  return deckId
}

export async function clearUser(db: D1Database, owner: string) {
  await db.batch(['sessions', 'card_progress', 'cards', 'decks'].map((table) => db.prepare(`DELETE FROM ${table} WHERE owner_sub = ?`).bind(owner)))
  await db.prepare(`UPDATE users SET seeded_at = NULL, seed_version = NULL WHERE owner_sub = ?`).bind(owner).run()
}
