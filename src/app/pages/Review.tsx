import { useState } from 'react'
import { Link } from 'react-router'

import { Button, Spinner } from '../components/ui'
import { recordSession, useInvalidate, useReviewQueue } from '../lib/api'
import type { ReviewItem } from '../lib/api'

export function Review() {
  const { data, isLoading } = useReviewQueue()
  const invalidate = useInvalidate()
  const [cap, setCap] = useState(Number(localStorage.getItem('sori_review_cap') ?? '50'))
  const [seed, setSeed] = useState(0)
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [done, setDone] = useState(false)
  const [correct, setCorrect] = useState(0)
  const [answers, setAnswers] = useState<{ deckId: string; cardId: string; correct: boolean }[]>([])

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Spinner />
      </div>
    )
  }

  const allDue = data?.items ?? []
  const capped = allDue.slice(0, cap)
  const queue = capped.slice().sort((a, b) => ((a.id + seed).localeCompare(b.id + seed)))
  const cards: ReviewItem[] = seed === 0 ? capped : queue

  if (cards.length === 0) {
    return (
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">All caught up</h1>
        <p className="mt-2 text-[14.5px] text-muted">
          Nothing is due for review right now. Study a unit to start building your queue.
        </p>
        <Link to="/" className="mt-4 inline-block text-[14px] font-medium text-accent">
          Back to course
        </Link>
      </div>
    )
  }

  if (done) {
    const pct = Math.round((correct / cards.length) * 100)
    return (
      <div className="mx-auto max-w-md text-center">
        <h1 className="text-[26px] font-bold tracking-[-0.02em]">Review complete</h1>
        <p className="mt-2 text-[14.5px] text-muted">
          {correct} of {cards.length} correct · {pct}%
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button
            onClick={() => {
              setIndex(0)
              setFlipped(false)
              setDone(false)
              setCorrect(0)
              setAnswers([])
              setSeed((s) => s + 1)
            }}
          >
            Review again
          </Button>
          <Link to="/" className="inline-flex h-9 items-center rounded-control px-3 text-[14px] text-muted hover:text-fg">
            Course
          </Link>
        </div>
      </div>
    )
  }

  const card = cards[index]

  const finish = (all: { deckId: string; cardId: string; correct: boolean }[]) => {
    setDone(true)
    const byDeck = new Map<string, { cardId: string; correct: boolean }[]>()
    for (const a of all) byDeck.set(a.deckId, [...(byDeck.get(a.deckId) ?? []), { cardId: a.cardId, correct: a.correct }])
    void Promise.all([...byDeck].map(([deckId, results]) => recordSession(deckId, 'flashcards', results, 0))).then(() =>
      invalidate('decks', 'stats', 'review', 'me'),
    )
  }

  const answer = (ok: boolean) => {
    const next = [...answers, { deckId: card.deckId, cardId: card.id, correct: ok }]
    setAnswers(next)
    if (ok) setCorrect((c) => c + 1)
    setFlipped(false)
    if (index + 1 >= cards.length) finish(next)
    else setIndex(index + 1)
  }

  return (
    <div className="mx-auto max-w-md">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
        <span>
          {index + 1} / {cards.length} due{allDue.length > cards.length ? ` (capped from ${allDue.length})` : ''}
        </span>
        <span className="inline-flex items-center gap-1.5">
          Daily cap
          <select
            value={cap}
            onChange={(e) => { localStorage.setItem('sori_review_cap', e.target.value); setCap(Number(e.target.value)) }}
            className="rounded-control border border-line bg-surface px-2 py-0.5 text-[11.5px]"
          >
            {[20, 50, 100, 200].map((n) => (
              <option key={n} value={n}>{n}</option>
            ))}
          </select>
          <span>· Level {card.level} · Unit {card.unit}</span>
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-[2px] bg-raised">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${(index / cards.length) * 100}%` }} />
      </div>

      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="mt-4 flex min-h-[240px] w-full flex-col items-center justify-center gap-2 rounded-card bg-surface p-6 text-center shadow-card"
      >
        <span className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-faint">{card.deckTitle}</span>
        {!flipped ? (
          <span className="text-[26px] font-bold">{card.term}</span>
        ) : (
          <span className="text-[20px] font-medium text-muted">{card.definition}</span>
        )}
        {!flipped && <span className="mt-2 text-[12px] text-faint">Tap to reveal</span>}
      </button>

      <div className="mt-4 flex gap-2">
        <button
          type="button"
          onClick={() => answer(false)}
          className="flex-1 rounded-control bg-surface px-3 py-2.5 text-[14px] font-medium shadow-card hover:bg-raised"
        >
          Again
        </button>
        <button
          type="button"
          onClick={() => answer(true)}
          className="flex-1 rounded-control bg-accent px-3 py-2.5 text-[14px] font-medium text-white"
        >
          Got it
        </button>
      </div>
      <p className="mt-3 text-center text-[12px] text-faint">
        Reviews cover every word you have studied, even inside locked units.
      </p>
    </div>
  )
}
