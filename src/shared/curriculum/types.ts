// The course map: 5 levels mapped to TOPIK, each made of units that follow the
// same cycle (vocabulary, grammar, dialogue, practice).

export type Word = [korean: string, english: string, frequency?: 'core' | 'high' | 'mid' | 'low']

export interface GrammarPoint {
  pattern: string
  gloss: string
  note: string
  examples: [korean: string, english: string][]
}

export interface DialogueLine {
  who: string
  ko: string
  en: string
}

export interface Dialogue {
  title: string
  lines: DialogueLine[]
}

export interface Unit {
  title: string
  goal: string
  vocabulary: Word[]
  grammar: GrammarPoint[]
  dialogue?: Dialogue
}

/** A themed, on-demand vocabulary deck that sits outside the course ladder. */
export interface WordBank {
  id: string
  title: string
  description: string
  level: string
  hue: number
  words: Word[]
}

export interface Level {
  level: number
  name: string
  topik: string
  cefr: string
  vocabTarget: string
  patterns: number
  weeks: string
  blurb: string
  units: Unit[]
}
