import { Check, RotateCcw, Volume2, X } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'

import { TOPIK_QUESTIONS, TOPIK_TOTAL, sectionLabel } from '../../shared/curriculum/topik'
import type { TopikQuestion } from '../../shared/curriculum/topik'
import { cx } from '../lib/cx'
import { speak } from '../lib/speak'

const LEVELS = [1, 2, 3, 4, 5]

function shuffle<T>(list: T[]): T[] {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}


export function Topik() {
  const [level, setLevel] = useState(0)
  const [round, setRound] = useState(0)
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [results, setResults] = useState<{ question: TopikQuestion; correct: boolean }[]>([])

  const pool = useMemo(() => {
    const source = level === 0 ? TOPIK_QUESTIONS : TOPIK_QUESTIONS.filter((q) => q.level === level)
    const shuffled = shuffle(source)
    return level === 0 ? shuffled.slice(0, 10) : shuffled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [level, round])

  const question = pool[index]
  const done = index >= pool.length

  useEffect(() => {
    if (question?.section === 'listening' && question.passage && picked === null) speak(question.passage)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question?.id])

  function choose(choice: number) {
    if (picked !== null || !question) return
    setPicked(choice)
    setResults((r) => [...r, { question, correct: choice === question.answer }])
  }

  function next() {
    setPicked(null)
    setIndex((i) => i + 1)
  }

  function restart(nextLevel = level) {
    setLevel(nextLevel)
    setIndex(0)
    setPicked(null)
    setResults([])
    setRound((r) => r + 1)
  }

  const correctCount = results.filter((r) => r.correct).length
  const answered = results.length

  return (
    <div className="mx-auto max-w-[760px]">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Exam practice</p>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">TOPIK drill</h1>
      <p className="mt-1 text-[14.5px] text-muted">
        {TOPIK_TOTAL} questions in the shape of TOPIK I and TOPIK II tasks. Listening items are spoken aloud in
        Korean, so read the question before you play the line again.
      </p>

      <div className="mt-5 flex flex-wrap items-center gap-1 rounded-control bg-surface p-1 shadow-card">
        {[0, ...LEVELS].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => restart(key)}
            className={cx(
              'h-8 rounded-[7px] px-3 text-[13px] font-medium transition-colors',
              level === key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg',
            )}
          >
            {key === 0 ? 'Mixed 10' : `Level ${key}`}
          </button>
        ))}
        <Link to="/grammar" className="ml-auto pr-2 text-[12.5px] text-muted hover:text-fg">
          Grammar index →
        </Link>
      </div>

      {!question && !done && <p className="mt-6 text-[14px] text-muted">No questions for this level yet.</p>}

      {question && (
        <section className="mt-5 rounded-card bg-surface p-5 shadow-card sm:p-6">
          <div className="flex items-center justify-between text-[12.5px] text-muted">
            <span>
              Question {index + 1} of {pool.length} · Level {question.level} · {sectionLabel[question.section]}
            </span>
            {answered > 0 && <span className="tabular-nums">{correctCount}/{answered} correct</span>}
          </div>
          <div className="mt-2 h-1 overflow-hidden rounded-[2px] bg-raised">
            <div className="h-full rounded-[2px] bg-accent transition-[width] duration-300" style={{ width: `${(index / pool.length) * 100}%` }} />
          </div>

          {question.section === 'listening' ? (
            <div className="mt-5 flex flex-wrap items-center gap-3 rounded-card bg-raised/60 px-4 py-3">
              <button
                type="button"
                onClick={() => question.passage && speak(question.passage)}
                className="inline-flex h-9 items-center gap-2 rounded-control bg-accent px-3 text-[13px] font-semibold text-white"
              >
                <Volume2 className="size-4" /> Play
              </button>
              <span className="text-[13px] text-muted">
                {picked === null ? 'Listen, then choose the answer.' : question.passage}
              </span>
            </div>
          ) : (
            question.passage && (
              <p className="mt-5 whitespace-pre-line rounded-card bg-raised/60 px-4 py-3 text-[15px] leading-relaxed">
                {question.passage}
              </p>
            )
          )}

          <h2 className="mt-5 text-[17px] font-semibold">{question.prompt}</h2>

          <ul className="mt-3 grid gap-2">
            {question.choices.map((choice, i) => {
              const isAnswer = i === question.answer
              const isPicked = picked === i
              return (
                <li key={i}>
                  <button
                    type="button"
                    onClick={() => choose(i)}
                    disabled={picked !== null}
                    className={cx(
                      'flex w-full items-center gap-3 rounded-control border px-4 py-2.5 text-left text-[14.5px] transition-colors',
                      picked === null && 'border-line hover:border-accent hover:bg-accent-soft/40',
                      picked !== null && isAnswer && 'border-success bg-success-soft text-success',
                      picked !== null && isPicked && !isAnswer && 'border-danger bg-danger-soft text-danger',
                      picked !== null && !isAnswer && !isPicked && 'border-line opacity-60',
                    )}
                  >
                    <span className="grid size-6 shrink-0 place-items-center rounded-full border border-current text-[11.5px] font-semibold">
                      {['A', 'B', 'C', 'D'][i]}
                    </span>
                    <span className="flex-1">{choice}</span>
                    {picked !== null && isAnswer && <Check className="size-4" />}
                    {picked !== null && isPicked && !isAnswer && <X className="size-4" />}
                  </button>
                </li>
              )
            })}
          </ul>

          {picked !== null && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <p className="min-w-0 flex-1 text-[13.5px] leading-relaxed text-muted">{question.explanation}</p>
              <button
                type="button"
                onClick={next}
                className="inline-flex h-9 items-center rounded-control bg-fg px-4 text-[13.5px] font-semibold text-white"
              >
                {index + 1 === pool.length ? 'See result' : 'Next'}
              </button>
            </div>
          )}
        </section>
      )}

      {done && (
        <section className="mt-5 rounded-card bg-surface p-6 text-center shadow-card">
          <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Result</p>
          <p className="mt-2 text-[40px] font-bold tabular-nums">
            {correctCount}
            <span className="text-[22px] text-faint">/{pool.length}</span>
          </p>
          <p className="mt-1 text-[14px] text-muted">
            {correctCount === pool.length
              ? 'Every question right. Try a harder level.'
              : correctCount >= pool.length * 0.8
                ? 'Above the pass mark — keep the streak going.'
                : 'Review the unit for each miss, then run it again.'}
          </p>
          <ul className="mx-auto mt-5 max-w-md divide-y divide-line text-left">
            {results
              .filter((r) => !r.correct)
              .map((r) => (
                <li key={r.question.id} className="py-2 text-[13.5px]">
                  <span className="font-medium">Level {r.question.level}</span> · {sectionLabel[r.question.section]} ·{' '}
                  <span className="text-muted">{r.question.prompt}</span>
                </li>
              ))}
            {results.every((r) => r.correct) && <li className="py-2 text-[13.5px] text-muted">No misses.</li>}
          </ul>
          <button
            type="button"
            onClick={() => restart()}
            className="mt-5 inline-flex h-9 items-center gap-2 rounded-control bg-accent px-4 text-[13.5px] font-semibold text-white"
          >
            <RotateCcw className="size-4" /> Run it again
          </button>
        </section>
      )}
    </div>
  )
}
