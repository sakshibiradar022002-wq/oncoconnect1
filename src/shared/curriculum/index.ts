import { level1 } from './level1'
import { level2 } from './level2'
import { level3 } from './level3'
import { level4 } from './level4'
import { level5 } from './level5'
import type { Level, Unit } from './types'
import { WORD_BANKS } from './vocab/banks'
import { topUpVocabulary } from './topup'

export type { Dialogue, DialogueLine, GrammarPoint, Level, Unit, Word, WordBank } from './types'
export { WORD_BANKS }

export const LEVELS: Level[] = [level1, level2, level3, level4, level5]

// Bump this whenever the seeded curriculum changes so existing users get re-seeded.
export const CURRICULUM_VERSION = 2

// Ensure every course unit has at least 75 distinct vocabulary words.
topUpVocabulary(LEVELS)

export const GRAMMAR_TOTAL = LEVELS.reduce((n, level) => n + level.patterns, 0)
export const UNIT_TOTAL = LEVELS.reduce((n, level) => n + level.units.length, 0)
export const BANK_WORD_TOTAL = WORD_BANKS.reduce((n, bank) => n + bank.words.length, 0)

/** A unit is unlocked when the previous unit in the course is at 80% mastery. */
export const PASS_MARK = 80

export interface FlatUnit {
  level: Level
  unit: Unit
  index: number
  number: number
  key: string
}

/** Every unit in course order, so the app can reason about what comes next. */
export const COURSE: FlatUnit[] = LEVELS.flatMap((level) =>
  level.units.map((unit, index) => ({ level, unit, index, number: index + 1, key: `${level.level}-${index + 1}` })),
)

export function unitTitle(level: number, unit: number): string {
  const found = LEVELS.find((l) => l.level === level)
  return found?.units[unit - 1]?.title ?? ''
}

export const levelHue = (level: number) => [265, 212, 158, 26, 338][Math.max(0, Math.min(4, level - 1))]