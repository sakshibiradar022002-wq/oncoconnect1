import type { Level, Word } from './types'
import { WORD_BANKS } from './vocab/banks'

const TARGET = 75

/** Build a deduplicated master pool of [korean, english] pairs. */
function buildPool(levels: Level[]): Word[] {
  const seen = new Set<string>()
  const pool: Word[] = []
  const add = (w: Word) => {
    const key = w[0]
    if (seen.has(key)) return
    seen.add(key)
    pool.push(w)
  }
  for (const level of levels) {
    for (const unit of level.units) {
      for (const w of unit.vocabulary) add(w)
    }
  }
  for (const bank of WORD_BANKS) {
    for (const w of bank.words) add(w)
  }
  return pool
}

/** Mutate each unit so its vocabulary has at least TARGET distinct words. */
export function topUpVocabulary(levels: Level[]): void {
  const pool = buildPool(levels)
  if (pool.length < TARGET) return
  levels.forEach((level, li) => {
    level.units.forEach((unit, ui) => {
      const existing = new Set(unit.vocabulary.map((w) => w[0]))
      if (unit.vocabulary.length >= TARGET) return
      // Rotate start offset so different units get different filler words.
      const start = (li * 37 + ui * 13) % pool.length
      let idx = start
      let guard = 0
      while (unit.vocabulary.length < TARGET && guard < pool.length) {
        const w = pool[idx % pool.length]
        if (!existing.has(w[0])) {
          unit.vocabulary.push([w[0], w[1], w[2]])
          existing.add(w[0])
        }
        idx++
        guard++
      }
    })
  })
}