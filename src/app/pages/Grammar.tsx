import { useMemo, useState } from 'react'
import { Link } from 'react-router'

import { LEVELS } from '../../shared/curriculum'
import { useDecks } from '../lib/api'

export function Grammar() {
  const { data } = useDecks()
  const decks = data?.items ?? []
  const [query, setQuery] = useState('')

  const deckIndex = useMemo(() => {
    const m = new Map<string, string>()
    for (const d of decks) m.set(`${d.level}-${d.unit}`, d.id)
    return m
  }, [decks])

  const items = useMemo(() => {
    const out: { level: number; unit: number; title: string; pattern: string; gloss: string; note: string; deckId: string | null }[] = []
    for (const level of LEVELS) {
      level.units.forEach((unit, idx) => {
        for (const g of unit.grammar) {
          out.push({
            level: level.level,
            unit: idx + 1,
            title: unit.title,
            pattern: g.pattern,
            gloss: g.gloss,
            note: g.note,
            deckId: deckIndex.get(`${level.level}-${idx + 1}`) ?? null,
          })
        }
      })
    }
    return out
  }, [deckIndex])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items
    return items.filter(
      (it) =>
        it.pattern.toLowerCase().includes(q) ||
        it.gloss.toLowerCase().includes(q) ||
        it.note.toLowerCase().includes(q) ||
        it.title.toLowerCase().includes(q),
    )
  }, [items, query])

  return (
    <div>
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">Grammar index</h1>
      <p className="mt-1 text-[14.5px] text-muted">
        {items.length} patterns across {LEVELS.length} levels. Search by pattern, meaning, or unit.
      </p>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search grammar…"
        className="mt-4 w-full rounded-control border border-line bg-surface px-4 py-2.5 text-[14.5px] outline-none focus:border-accent"
      />
      <ul className="mt-6 flex flex-col gap-2">
        {filtered.map((it, idx) => (
          <li key={idx} className="rounded-card bg-surface p-4 shadow-card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-[15px] font-semibold">{it.pattern}</p>
              <span className="text-[12px] font-medium text-accent">{it.gloss}</span>
            </div>
            <p className="mt-1 text-[12.5px] text-muted">
              Level {it.level} · Unit {it.unit} · {it.title}
            </p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{it.note}</p>
            {it.deckId && (
              <Link to={`/decks/${it.deckId}`} className="mt-2 inline-block text-[13px] font-medium text-accent hover:underline">
                Open unit →
              </Link>
            )}
          </li>
        ))}
        {filtered.length === 0 && <p className="text-[14px] text-muted">No patterns match.</p>}
      </ul>
    </div>
  )
}
