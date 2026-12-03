import { ArrowRight, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'

import { BANK_WORD_TOTAL, WORD_BANKS } from '../../shared/curriculum'
import type { Deck } from '../../shared/types'
import { ProgressRing } from '../components/DeckCard'
import { Skeleton } from '../components/ui'
import { api, useDecks } from '../lib/api'
import { cx } from '../lib/cx'

// A flat index so the search box can look across every bank at once.
const INDEX = WORD_BANKS.flatMap((bank) =>
  bank.words.map(([ko, en, frequency]) => ({ ko, en, frequency, bankId: bank.id, bankTitle: bank.title, level: bank.level })),
)

export function Vocabulary() {
  const navigate = useNavigate()
  const { data, isLoading } = useDecks()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<'all' | 'TOPIK I' | 'TOPIK II'>('all')
  const [opening, setOpening] = useState<string | null>(null)

  const seeded = useMemo(() => {
    const map = new Map<string, Deck>()
    for (const deck of data?.items ?? []) if (deck.bank) map.set(deck.bank, deck)
    return map
  }, [data])

  const banks = WORD_BANKS.filter((b) => filter === 'all' || b.level === filter)
  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (q.length < 1) return []
    return INDEX.filter((w) => w.ko.includes(q) || w.en.toLowerCase().includes(q)).slice(0, 80)
  }, [query])

  async function open(bankId: string) {
    const deck = seeded.get(bankId)
    if (deck) return navigate(`/decks/${deck.id}`)
    setOpening(bankId)
    try {
      const { deckId } = await api<{ deckId: string }>(`/decks/banks/${bankId}`, { method: 'POST' })
      navigate(`/decks/${deckId}`)
    } finally {
      setOpening(null)
    }
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Reference</p>
          <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">Word bank</h1>
          <p className="mt-1 max-w-2xl text-[14.5px] text-muted">
            {BANK_WORD_TOTAL.toLocaleString()} words from the TOPIK I and TOPIK II lists, grouped by initial
            consonant in dictionary order. Study a bank and its words join your reviews.
          </p>
        </div>
        <div className="flex items-center gap-1 rounded-control bg-surface p-1 shadow-card">
          {(['all', 'TOPIK I', 'TOPIK II'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cx(
                'h-8 rounded-[7px] px-3 text-[13px] font-medium transition-colors',
                filter === key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg',
              )}
            >
              {key === 'all' ? 'All' : key}
            </button>
          ))}
        </div>
      </div>

      <label className="mt-6 flex h-11 items-center gap-2.5 rounded-control bg-surface px-3.5 shadow-card">
        <Search className="size-4 text-faint" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search Korean or English — 가다, market, 배우다…"
          className="h-full w-full bg-transparent text-[14px] outline-none placeholder:text-faint"
        />
        {query && (
          <button type="button" onClick={() => setQuery('')} className="text-[12.5px] text-muted hover:text-fg">
            Clear
          </button>
        )}
      </label>

      {query.trim() ? (
        <div className="mt-4">
          <p className="text-[12.5px] text-muted">{results.length === 80 ? 'First 80 matches' : `${results.length} matches`}</p>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-card bg-surface shadow-card">
            {results.map((w) => (
              <li key={`${w.bankId}:${w.ko}`}>
                <button
                  type="button"
                  onClick={() => open(w.bankId)}
                  className="flex w-full items-center gap-4 px-5 py-2.5 text-left transition-colors hover:bg-raised/60"
                >
                  <span className="min-w-[110px] text-[15px] font-semibold">{w.ko}</span>
                  <span className="min-w-0 flex-1 truncate text-[13.5px] text-muted">{w.en}</span>
                  {w.frequency === 'core' && (
                    <span className="rounded-[5px] bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                      Core
                    </span>
                  )}
                  <span className="hidden text-[12px] text-faint sm:block">{w.bankTitle}</span>
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="px-5 py-6 text-[13.5px] text-muted">No words match “{query}”.</li>}
          </ul>
        </div>
      ) : (
        <div className="mt-6 grid gap-2">
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-[68px] rounded-card" />)}
          {banks.map((bank) => {
            const deck = seeded.get(bank.id)
            const busy = opening === bank.id
            return (
              <button
                key={bank.id}
                type="button"
                onClick={() => open(bank.id)}
                disabled={busy}
                className="group grid grid-cols-[40px_1fr_auto] items-center gap-4 rounded-card bg-surface px-5 py-3.5 text-left shadow-card transition-[box-shadow,transform] hover:-translate-y-0.5 hover:shadow-pop disabled:opacity-70"
              >
                <span
                  className="grid size-10 place-items-center rounded-[13px] text-[15px] font-bold text-white"
                  style={{ background: `linear-gradient(135deg, hsl(${bank.hue} 70% 60%), hsl(${bank.hue + 30} 70% 48%))` }}
                >
                  {bank.title.split(' · ')[1]?.replace(/ \d+\/\d+$/, '') ?? '·'}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[15px] font-semibold">{bank.title}</span>
                  <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                    <span>{bank.words.length} words</span>
                    {deck ? (
                      <>
                        {deck.dueCount > 0 && <span className="text-accent">{deck.dueCount} due</span>}
                        {deck.dueCount === 0 && deck.newCount > 0 && <span>{deck.newCount} new</span>}
                        {deck.mastery >= 80 && <span className="text-success">Mastered</span>}
                      </>
                    ) : (
                      <span className="text-faint">{busy ? 'Preparing…' : 'Not started'}</span>
                    )}
                  </span>
                </span>
                {deck ? (
                  <span className="relative grid place-items-center">
                    <ProgressRing value={deck.mastery} size={40} stroke={4} hue={bank.hue} />
                    <span className="absolute text-[10px] font-semibold tabular-nums">{deck.mastery}%</span>
                  </span>
                ) : (
                  <span className="grid size-9 place-items-center rounded-[11px] bg-accent-soft text-accent transition-transform group-hover:translate-x-0.5">
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
