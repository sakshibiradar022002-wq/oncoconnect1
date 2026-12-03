import { ArrowRight, Lock } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'

import { BANK_WORD_TOTAL, LEVELS, WORD_BANKS } from '../../shared/curriculum'
import { TOPIK_TOTAL } from '../../shared/curriculum/topik'
import { ProgressRing } from '../components/DeckCard'
import { EmptyState, Skeleton } from '../components/ui'
import { useDecks, useMe, useStats } from '../lib/api'
import { cx } from '../lib/cx'

export function Library() {
  const { data: me } = useMe()
  const { data: stats } = useStats()
  const { data, isLoading } = useDecks()
  const dailyGoal = Number(localStorage.getItem('sori_daily_goal') ?? '20')
  const decks = data?.items ?? []
  const [showAll, setShowAll] = useState(false)

  const placement = Number(localStorage.getItem('sori_placement') ?? '0')

  const byLevel = LEVELS.map((level) => ({
    level,
    decks: decks.filter((d) => d.level === level.level).sort((a, b) => a.unit - b.unit),
  }))

  // A unit unlocks when the previous unit in course order is at 80% mastery,
  // or when a placement test has skipped ahead of it.
  const unlocked = new Map<string, boolean>()
  // For locked units, how close the previous unit is to the 80% unlock gate.
  const prevMasteryMap = new Map<string, number>()
  let prevMastery = 100
  for (const { level, decks: units } of byLevel) {
    for (const deck of units) {
      const skipped = placement >= level.level
      const open = skipped || prevMastery >= 60
      unlocked.set(deck.id, open)
      prevMasteryMap.set(deck.id, prevMastery)
      prevMastery = skipped ? 100 : deck.mastery
    }
  }

  // Vocabulary banks are always open and sit outside the course ladder.
  const courseDecks = decks.filter((d) => !d.bank)
  const bankDecks = decks.filter((d) => d.bank)
  const dueUnlocked =
    courseDecks.filter((d) => unlocked.get(d.id)).reduce((n, d) => n + d.dueCount, 0) +
    bankDecks.reduce((n, d) => n + d.dueCount, 0)
  const next =
    courseDecks.find((d) => unlocked.get(d.id) && d.dueCount > 0) ??
    courseDecks.find((d) => unlocked.get(d.id)) ??
    courseDecks[0]
  const first = me?.user.name?.split(' ')[0]
  const hour = new Date().getHours()
  const totalUnits = courseDecks.length
  const passedUnits = courseDecks.filter((d) => d.mastery >= 80).length
  const totalCards = courseDecks.reduce((n, d) => n + d.cardCount, 0)
  const estHours = Math.round((totalCards * 2) / 60)
  const coursePct = totalUnits ? Math.round((passedUnits / totalUnits) * 100) : 0
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-bold tracking-[-0.02em]">
            {hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}
            {first ? `, ${first}` : ''}
          </h1>
          <p className="mt-1 text-[14.5px] text-muted">
            {(() => {
              if (passedUnits === 0) {
                return `Welcome — pick a level and start with the first unit. ${totalUnits} units, ~${Math.round(totalCards / 10)} min each at your pace.`
              }
              if (dueUnlocked > 0 && next) {
                const mins = Math.max(2, Math.ceil((next.dueCount || next.cardCount) / 5))
                return `You are ${next.mastery}% through ${next.title} · ${dueUnlocked} card${dueUnlocked === 1 ? '' : 's'} due · about ${mins} min to finish`
              }
              if (passedUnits === totalUnits && totalUnits > 0) {
                return 'All units mastered. Great work — keep reviewing to stay sharp.'
              }
              if (next) {
                return `${passedUnits} of ${totalUnits} units mastered · next up: ${next.title}`
              }
              return `${passedUnits} of ${totalUnits} units mastered. A good day to learn something new.`
            })()}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="h-2 w-48 overflow-hidden rounded-[2px] bg-raised">
              <div className="h-full rounded-[2px] bg-accent transition-[width] duration-500" style={{ width: `${coursePct}%` }} />
            </div>
            <label className="inline-flex items-center gap-1.5 text-[12px] text-muted">
              Daily goal
              <select
                value={dailyGoal}
                onChange={(e) => { localStorage.setItem('sori_daily_goal', e.target.value); window.location.reload() }}
                className="rounded-control border border-line bg-surface px-2 py-1 text-[12px]"
              >
                {[10, 20, 30, 45, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} min
                  </option>
                ))}
              </select>
            </label>
            <span className="text-[12.5px] text-muted">
              {coursePct}% complete · est. finish{' '}
              {new Date(Date.now() + Math.round(estHours / (dailyGoal / 20)) * 24 * 60 * 60 * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{' '}
              at {dailyGoal} min/day{stats?.streak ? ` · 🔥 ${stats.streak}-day streak` : ''}
            </span>
          </div>
        </div>
        <Link
          to="/review"
          className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[13.5px] font-medium text-accent"
        >
          Review all due
        </Link>
      </div>

      {passedUnits === 0 && (
        <Link
          to="/placement"
          className="group mt-6 flex items-center justify-between gap-4 rounded-card border border-dashed border-accent/40 bg-accent-soft/40 px-5 py-4 transition-colors hover:bg-accent-soft"
        >
          <span>
            <span className="block text-[14px] font-semibold text-fg">Already know some Korean?</span>
            <span className="mt-0.5 block text-[13px] text-muted">Skip ahead with the 5-minute placement test instead of starting at Hangul.</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Take the test <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      {next && unlocked.get(next.id) && (
        <Link
          to={`/decks/${next.id}/learn`}
          className="group mt-8 flex items-center gap-5 rounded-card bg-fg p-5 text-white shadow-float transition-transform hover:-translate-y-0.5 sm:p-6"
        >
          <span
            className="grid size-14 shrink-0 place-items-center rounded-[18px] text-[20px] font-bold"
            style={{ background: `linear-gradient(135deg, hsl(${next.hue} 70% 60%), hsl(${next.hue + 30} 70% 48%))` }}
          >
            {next.level}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] text-white/60">
              {next.dueCount > 0 ? 'Continue where you left off' : 'Keep it fresh'}
            </span>
            <span className="mt-0.5 block truncate text-[18px] font-semibold">{next.title}</span>
            <span className="mt-0.5 block text-[13px] text-white/60">
              {next.dueCount > 0 ? `${next.dueCount} cards due` : `${next.cardCount} cards`}, about{' '}
              {Math.max(2, Math.ceil((next.dueCount || next.cardCount) / 5))} minutes
            </span>
          </span>
          <span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-white text-fg transition-transform group-hover:translate-x-0.5">
            <ArrowRight className="size-4" />
          </span>
        </Link>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <Link
          to="/vocabulary"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">Word bank</span>
          <span className="text-[13px] text-muted">
            {BANK_WORD_TOTAL.toLocaleString()} extra words in {WORD_BANKS.length} decks
          </span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Browse <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          to="/topik"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">TOPIK drill</span>
          <span className="text-[13px] text-muted">{TOPIK_TOTAL} exam-style questions by level</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Start <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          to="/writing"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">Writing lab</span>
          <span className="text-[13px] text-muted">Trace syllables and check stroke order</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Practise <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          to="/speaking"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">Speaking</span>
          <span className="text-[13px] text-muted">Shadow phrases and record yourself</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Practise <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          to="/listening"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">Listening</span>
          <span className="text-[13px] text-muted">Hear phrases and pick what was said</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Practise <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
        <Link
          to="/books"
          className="group flex flex-wrap items-center gap-x-3 gap-y-1 rounded-card border border-line bg-surface/60 px-5 py-3 transition-colors hover:bg-surface"
        >
          <span className="text-[13.5px] font-semibold">Ewha books</span>
          <span className="text-[13px] text-muted">Textbooks and PDF references</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Open <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      </div>

      <div className="mt-10 flex flex-col gap-10">
        {isLoading &&
          Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-[168px] rounded-card" />)}
        {!showAll ? (
          <section>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Up next</p>
                <h2 className="mt-1 text-[20px] font-bold tracking-[-0.02em]">Your next {Math.min(3, courseDecks.length)} units</h2>
                <p className="mt-0.5 text-[13.5px] text-muted">Start with the first one; the rest unlock as you go.</p>
              </div>
              <button type="button" onClick={() => setShowAll(true)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium">
                View full syllabus
              </button>
            </div>
            <ul className="mt-4 flex flex-col gap-2">
              {courseDecks
                .slice(
                  Math.max(0, courseDecks.findIndex((d) => d.id === next?.id)),
                  Math.max(0, courseDecks.findIndex((d) => d.id === next?.id)) + 3,
                )
                .map((deck) => {
                  const isUnlocked = unlocked.get(deck.id) ?? false
                  const inner = (
                    <div
                      className={cx(
                        'group grid grid-cols-[40px_1fr_auto] items-center gap-4 rounded-card bg-surface px-5 py-3.5 shadow-card transition-[box-shadow,transform]',
                        isUnlocked ? 'hover:-translate-y-0.5 hover:shadow-pop' : 'opacity-60',
                      )}
                    >
                      <span className="grid size-10 place-items-center rounded-[13px] text-[14px] font-bold text-white" style={{ background: `linear-gradient(135deg, hsl(${deck.hue} 70% 60%), hsl(${deck.hue + 30} 70% 48%))` }}>
                        {isUnlocked ? deck.unit : <Lock className="size-4" />}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold">
                          {deck.title}
                          {deck.unit > 0 && deck.unit % 5 === 0 && (
                            <span className="ml-2 inline-flex items-center rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] font-semibold text-warning">
                              Checkpoint
                            </span>
                          )}
                        </p>
                        <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                          <span>{deck.cardCount} words</span>
                          {deck.dueCount > 0 && <span className="text-accent">{deck.dueCount} due</span>}
                          {deck.lastStudiedAt && <span>Studied recently</span>}
                          {!isUnlocked && (() => {
                            const pm = prevMasteryMap.get(deck.id) ?? 0
                            return (
                              <span className="inline-flex items-center gap-2" title={`Unlocks at 60% mastery of the previous unit (currently ${pm}%).`}>
                                <span className="h-1.5 w-20 overflow-hidden rounded-full bg-raised">
                                  <span className="block h-full rounded-full bg-warning" style={{ width: `${Math.min(100, (pm / 60) * 100)}%` }} />
                                </span>
                              </span>
                            )
                          })()}
                        </p>
                      </div>
                      <div className="relative grid place-items-center">
                        <ProgressRing value={deck.mastery} size={40} stroke={4} hue={deck.hue} />
                        <span className="absolute text-[10px] font-semibold tabular-nums">{deck.mastery}%</span>
                      </div>
                    </div>
                  )
                  return (
                    <li key={deck.id}>
                      {isUnlocked ? <Link to={`/decks/${deck.id}`}>{inner}</Link> : inner}
                    </li>
                  )
                })}
            </ul>
          </section>
        ) : (
          <>
            {byLevel.map(({ level, decks: units }) => {
              const passed = units.filter((d) => d.mastery >= 80).length
              return (
                <section key={level.level}>
                  <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">
                        Level {level.level} · {level.topik}
                      </p>
                      <h2 className="mt-1 text-[20px] font-bold tracking-[-0.02em]">{level.name}</h2>
                      <p className="mt-0.5 text-[13.5px] text-muted">
                        {level.cefr} · {level.vocabTarget} · {level.weeks} · {passed}/{units.length} units mastered
                      </p>
                    </div>
                    <div className="h-2 w-40 overflow-hidden rounded-[2px] bg-raised">
                      <div
                        className="h-full rounded-[2px] bg-accent transition-[width] duration-500"
                        style={{ width: `${units.length ? (passed / units.length) * 100 : 0}%` }}
                      />
                    </div>
                  </div>
                  <p className="mt-2 max-w-2xl text-[13.5px] text-muted">{level.blurb}</p>
                  <ul className="mt-4 flex flex-col gap-2">
                    {units.map((deck) => {
                      const isUnlocked = unlocked.get(deck.id) ?? false
                      const inner = (
                        <div
                          className={cx(
                            'group grid grid-cols-[40px_1fr_auto] items-center gap-4 rounded-card bg-surface px-5 py-3.5 shadow-card transition-[box-shadow,transform]',
                            isUnlocked ? 'hover:-translate-y-0.5 hover:shadow-pop' : 'opacity-60',
                          )}
                        >
                          <span className="grid size-10 place-items-center rounded-[13px] text-[14px] font-bold text-white" style={{ background: `linear-gradient(135deg, hsl(${deck.hue} 70% 60%), hsl(${deck.hue + 30} 70% 48%))` }}>
                            {isUnlocked ? deck.unit : <Lock className="size-4" />}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[15px] font-semibold">
                              {deck.title}
                              {deck.unit > 0 && deck.unit % 5 === 0 && (
                                <span className="ml-2 inline-flex items-center rounded-full bg-warning-soft px-2 py-0.5 text-[10.5px] font-semibold text-warning">
                                  Checkpoint
                                </span>
                              )}
                            </p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12.5px] text-muted">
                              <span>{deck.cardCount} words</span>
                              {deck.dueCount > 0 && <span className="text-accent">{deck.dueCount} due</span>}
                              {deck.lastStudiedAt && <span>Studied recently</span>}
                              {!isUnlocked && (() => {
                                const pm = prevMasteryMap.get(deck.id) ?? 0
                                return (
                                  <span className="inline-flex items-center gap-2" title={`Unlocks at 60% mastery of the previous unit (currently ${pm}%).`}>
                                    <span className="h-1.5 w-20 overflow-hidden rounded-full bg-raised">
                                      <span className="block h-full rounded-full bg-warning" style={{ width: `${Math.min(100, (pm / 60) * 100)}%` }} />
                                    </span>
                                  </span>
                                )
                              })()}
                            </p>
                          </div>
                          <div className="relative grid place-items-center">
                            <ProgressRing value={deck.mastery} size={40} stroke={4} hue={deck.hue} />
                            <span className="absolute text-[10px] font-semibold tabular-nums">{deck.mastery}%</span>
                          </div>
                        </div>
                      )
                      return (
                        <li key={deck.id}>
                          {isUnlocked ? <Link to={`/decks/${deck.id}`}>{inner}</Link> : inner}
                        </li>
                      )
                    })}
                  </ul>
                </section>
              )
            })}
            <div className="flex justify-center">
              <button type="button" onClick={() => setShowAll(false)} className="inline-flex h-9 items-center gap-1.5 rounded-control border border-line bg-surface px-3 text-[13.5px] font-medium">
                Collapse syllabus
              </button>
            </div>
          </>
        )}
        <section className="mt-12 rounded-card border border-line bg-surface/60 p-6">
          <h3 className="text-[16px] font-semibold">How Sori works</h3>
          <ul className="mt-3 grid gap-2 text-[13.5px] text-muted sm:grid-cols-2">
            <li>• Spaced repetition (SRS) schedules each card right before you forget it.</li>
            <li>• A unit unlocks at 60% mastery of the previous one — or skip via the placement test.</li>
            <li>• Mastery = 80%+ correct on a card across sessions; units show a checkpoint every 5 units.</li>
            <li>• Review caps daily load so due counts never balloon (set your cap in Review).</li>
            <li>• Freebuff account keeps progress synced across devices.</li>
            <li>• Audio uses a consistent server-side Korean voice (Google TTS) for correct batchim/pronunciation, falling back to a device voice if unavailable.</li>
          </ul>
        </section>

        {!isLoading && decks.length === 0 && (
          <EmptyState
            title="Your course is empty"
            description="Sign in again to seed the five-level Korean curriculum."
          />
        )}
      </div>
    </div>
  )
}
