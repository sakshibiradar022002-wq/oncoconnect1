// Types shared by the Worker (src/worker) and the app (src/app).

import type { Dialogue, GrammarPoint } from './curriculum'
export type { Dialogue, GrammarPoint } from './curriculum'

export const BRAND = 'Sori'

export type StudyMode = 'flashcards' | 'learn' | 'match'

export interface Deck {
  id: string
  level: number
  unit: number
  /** Set when the deck is a vocabulary bank rather than a course unit. */
  bank: string | null
  title: string
  description: string | null
  goal: string | null
  grammar: GrammarPoint[]
  dialogue: Dialogue | null
  hue: number
  cardCount: number
  mastered: number
  mastery: number
  dueCount: number
  newCount: number
  lastStudiedAt: number | null
  createdAt: number
  updatedAt: number
}

export interface Card {
  id: string
  deckId: string
  term: string
  definition: string
  frequency: string | null
  hasImage: boolean
  position: number
  progress: { correct: number; incorrect: number; streak: number; mastery: number; nextDue: number | null; lastSeen: number | null }
}

export interface Session {
  id: string
  deckId: string
  deckTitle?: string
  mode: StudyMode
  score: number
  total: number
  accuracy: number
  durationMs: number
  createdAt: number
}

export interface Me {
  user: { sub: string; name?: string; email?: string; picture?: string }
  streak: number
  seeded: boolean
  capabilities: { database: boolean; files: boolean; auth: 'freebuff' | 'development' }
}

export interface Stats {
  streak: number
  longestStreak: number
  sessions: number
  cardsMastered: number
  cardsTotal: number
  minutes: number
  days: { date: string; sessions: number; accuracy: number | null }[]
  recent: Session[]
  decks: { id: string; title: string; hue: number; mastery: number; cardCount: number }[]
}

export interface SessionResult {
  cardId: string
  correct: boolean
}
