import { ArrowLeft, ArrowRight, BookOpen, Brain, Layers, Mic, Square, Volume2, Shuffle } from 'lucide-react'
import { useRef, useState } from 'react'
import type { Card } from '../../shared/types'
import { Link, useParams } from 'react-router'

import { ProgressRing } from '../components/DeckCard'
import { Spinner } from '../components/ui'
import { useDeck } from '../lib/api'
import { cx } from '../lib/cx'
import { speak as speakFn } from '../lib/speak'

export function Deck() {
  const { id } = useParams()
  const { data, isLoading } = useDeck(id)

  if (isLoading || !data) {
    return (
      <div className="grid min-h-[50vh] place-items-center">
        <Spinner />
      </div>
    )
  }
  const { deck, cards } = data
  const weak = cards.filter((c) => c.progress.mastery < 40).length

  // Ewha textbook PDFs served from public/books (local reference).
  const ewhaBooks: { label: string; file: string }[] =
    deck.level === 1 ? [{ label: 'Ewha Korean 1', file: 'level1.pdf' }] :
    deck.level === 3 ? [{ label: 'Ewha Korean 3-1', file: 'level3-1.pdf' }, { label: '3-2', file: 'level3-2.pdf' }] :
    deck.level === 4 ? [{ label: 'Ewha Korean 4', file: 'level4.pdf' }] :
    deck.level === 5 ? [{ label: 'Ewha Korean 5', file: 'level5.pdf' }, { label: '6', file: 'level6.pdf' }] :
    []
  const modes = [
    { key: 'flashcards', label: 'Flashcards', detail: 'Flip through the words', icon: Layers, min: 1 },
    { key: 'learn', label: 'Learn', detail: 'Multiple choice, focused on weak cards', icon: Brain, min: 4 },
    { key: 'match', label: 'Match', detail: 'Pair Korean and English against the clock', icon: Shuffle, min: 3 },
  ] as const

  return (
    <div>
      <Link to={deck.bank ? '/vocabulary' : '/'} className="inline-flex h-8 items-center gap-1.5 text-[13.5px] text-muted hover:text-fg">
        <ArrowLeft className="size-4" />
        {deck.bank ? 'Words' : 'Course'}
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="relative grid place-items-center">
            <ProgressRing value={deck.mastery} size={64} stroke={5} hue={deck.hue} />
            <span className="absolute text-[13px] font-bold tabular-nums">{deck.mastery}%</span>
          </div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">
              {deck.bank ? 'Word bank' : `Level ${deck.level} · Unit ${deck.unit}`}
            </p>
            <h1 className="mt-1 text-[28px] font-bold tracking-[-0.02em]">{deck.title}</h1>
            {deck.goal && <p className="mt-1 max-w-2xl text-[14.5px] text-muted">{deck.goal}</p>}
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-faint">
              <span>{deck.cardCount} words</span>
              <span>{deck.mastered} mastered</span>
              {weak > 0 && <span className="text-warning">{weak} still learning</span>}
              {deck.lastStudiedAt && <span>Studied recently</span>}
            </p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-3 sm:grid-cols-3">
        {modes.map(({ key, label, detail, icon: Icon, min }) => {
          const disabled = cards.length < min
          return (
            <Link
              key={key}
              to={disabled ? '#' : `/decks/${deck.id}/${key}`}
              onClick={(e) => disabled && e.preventDefault()}
              className={cx(
                'group flex h-[108px] flex-col justify-between rounded-card bg-surface p-4 text-left shadow-card transition-[box-shadow,transform]',
                disabled ? 'pointer-events-none opacity-50' : 'hover:-translate-y-0.5 hover:shadow-pop',
              )}
            >
              <span className="grid size-9 place-items-center rounded-[12px] bg-accent-soft text-accent">
                <Icon className="size-4" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{label}</span>
                <span className="block text-[12.5px] text-muted">
                  {disabled ? `Needs at least ${min} words` : detail}
                </span>
              </span>
            </Link>
          )
        })}
      </div>

      {ewhaBooks.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-[12.5px] text-muted">Source textbook:</span>
          {ewhaBooks.map((b) => (
            <a
              key={b.file}
              href={`/books/${b.file}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center gap-1.5 rounded-control bg-surface px-3 text-[12.5px] font-medium shadow-card transition-colors hover:bg-surface-2"
            >
              <BookOpen className="size-3.5 text-accent" /> {b.label}
            </a>
          ))}
        </div>
      )}

      {deck.level === 1 && (
        <Link
          to="/writing"
          className="group mt-4 flex items-center justify-between gap-3 rounded-card border border-dashed border-accent/40 bg-accent-soft/40 px-5 py-3 transition-colors hover:bg-accent-soft"
        >
          <span className="text-[13.5px] font-semibold text-fg">Practice writing today's syllables</span>
          <span className="inline-flex items-center gap-1 text-[13px] font-medium text-accent">
            Open Writing lab <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>
      )}

      <section className="mt-8 rounded-card bg-surface p-5 shadow-card">
        <h2 className="flex items-center gap-2 text-[16px] font-semibold">
          <Mic className="size-4 text-accent" />
          Speaking drill
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Listen, then record yourself saying the word. Compare your pronunciation.
        </p>
        <SpeakingDrill cards={cards} />
      </section>

      <section className="mt-8 rounded-card bg-surface p-5 shadow-card">
        <h2 className="text-[16px] font-semibold">Dictation</h2>
        <p className="mt-1 text-[13px] text-muted">Listen and type the Korean word.</p>
        <Dictation cards={cards} />
      </section>

      {deck.grammar.length > 0 && (
        <section className="mt-10">
          <h2 className="flex items-center gap-2 text-[16px] font-semibold">
            <BookOpen className="size-4 text-accent" />
            Grammar
          </h2>
          <div className="mt-3 flex flex-col gap-3">
            {deck.grammar.map((g, i) => (
              <article key={i} className="rounded-card bg-surface p-5 shadow-card">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="text-[16px] font-semibold">{g.pattern}</h3>
                  <span className="text-[12.5px] font-medium text-accent">{g.gloss}</span>
                </div>
                <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{g.note}</p>
                {g.examples.length > 0 && (
                  <ul className="mt-3 flex flex-col gap-2 border-t border-line pt-3">
                    {g.examples.map(([ko, en], j) => (
                      <li key={j} className="grid gap-1 sm:grid-cols-[1fr_1fr] sm:gap-4">
                        <p className="text-[14.5px] font-medium">{ko}</p>
                        <p className="text-[13.5px] text-muted">{en}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {deck.dialogue && (
        <section className="mt-10">
          <h2 className="text-[16px] font-semibold">{deck.dialogue.title}</h2>
          <div className="mt-3 flex flex-col gap-2">
            {deck.dialogue.lines.map((line, i) => (
              <div key={i} className="rounded-card bg-surface px-5 py-3.5 shadow-card">
                <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-faint">{line.who}</p>
                <p className="mt-1 text-[15px] font-medium">{line.ko}</p>
                <p className="mt-0.5 text-[13px] text-muted">{line.en}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10">
        <h2 className="text-[16px] font-semibold">Vocabulary · {cards.length} words</h2>
        <ul className="mt-3 flex flex-col gap-2">
          {cards.map((card, i) => (
            <li key={card.id} className="grid grid-cols-[32px_1fr_1fr] items-center gap-4 rounded-card bg-surface px-5 py-3 shadow-card">
              <span className="text-[12px] tabular-nums text-faint">{i + 1}</span>
              <p className="text-[15px] font-medium">{card.term}{card.frequency ? <span className="ml-2 rounded-full bg-accent/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-accent">{card.frequency}</span> : null}</p>
              <p className="text-[14px] text-muted">{card.definition}</p>
            </li>
          ))}
          {cards.length === 0 && (
            <li className="rounded-card border-2 border-dashed border-line-strong py-10 text-center text-[14px] text-muted">
              No words in this unit yet
            </li>
          )}
        </ul>
      </section>
    </div>
  )
}

function Dictation({ cards }: { cards: Card[] }) {
  const [index, setIndex] = useState(0)
  const [value, setValue] = useState('')
  const [result, setResult] = useState<'correct' | 'wrong' | null>(null)
  if (cards.length === 0) return <p className="mt-3 text-[13px] text-muted">No words yet.</p>
  const card = cards[index % cards.length]
  const [ttsError, setTtsError] = useState<string | null>(null)
  const play = async () => {
    setTtsError(null)
    try {
      await speakFn(card.term)
    } catch {
      setTtsError('Could not play audio. Check your connection or install a Korean voice in your OS settings.')
    }
  }
  const check = () => {
    setResult(value.trim() === card.term.trim() ? 'correct' : 'wrong')
  }
  const next = () => {
    setIndex((i) => i + 1)
    setValue('')
    setResult(null)
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <button type="button" onClick={() => setIndex((i) => Math.max(0, i - 1))} className="text-[13px] text-muted hover:text-fg">Prev</button>
        <span className="text-[12.5px] text-muted">{index + 1} / {cards.length}</span>
        <button type="button" onClick={next} className="text-[13px] text-muted hover:text-fg">Next</button>
      </div>
      <div className="flex justify-center">
        <button type="button" onClick={play} className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[13px] font-medium text-accent">
          <Volume2 className="size-4" /> Play
        </button>
      </div>
      {ttsError && <p className="text-[12.5px] text-warning">{ttsError}</p>}
      <input
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && check()}
        placeholder="Type what you hear"
        className="rounded-control border border-line bg-bg px-4 py-2.5 text-[15px] outline-none focus:border-accent"
      />
      <div className="flex gap-2">
        <button type="button" onClick={check} className="flex-1 rounded-control bg-accent px-3 py-2 text-[14px] font-medium text-white">Check</button>
      </div>
      {result && (
        <p className={result === 'correct' ? 'text-[13.5px] text-success' : 'text-[13.5px] text-danger'}>
          {result === 'correct' ? 'Correct!' : `Answer: ${card.term}`}
        </p>
      )}
    </div>
  )
}

function SpeakingDrill({ cards }: { cards: Card[] }) {
  const [index, setIndex] = useState(0)
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [micError, setMicError] = useState<string | null>(null)
  const [micPending, setMicPending] = useState(false)
  const [ttsError, setTtsError] = useState<string | null>(null)
  const mediaRef = useRef<MediaRecorder | null>(null)
  const chunks = useRef<Blob[]>([])
  if (cards.length === 0) return <p className="mt-3 text-[13px] text-muted">No words yet.</p>
  const card = cards[index % cards.length]
  const speak = async () => {
    setTtsError(null)
    try {
      await speakFn(card.term)
    } catch {
      setTtsError('Could not play audio. Check your connection or install a Korean voice in your OS settings.')
    }
  }
  const start = async () => {
    setMicError(null)
    setMicPending(true)
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMicError('Microphone access is not supported in this browser.')
      setMicPending(false)
      return
    }
    if (typeof MediaRecorder === 'undefined') {
      setMicError('Audio recording is not supported in this browser.')
      setMicPending(false)
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mr = new MediaRecorder(stream)
      chunks.current = []
      mr.ondataavailable = (e) => { if (e.data.size > 0) chunks.current.push(e.data) }
      mr.onstop = () => {
        const blob = new Blob(chunks.current, { type: 'audio/webm' })
        setAudioUrl(URL.createObjectURL(blob))
        stream.getTracks().forEach((t) => t.stop())
      }
      mr.start()
      mediaRef.current = mr
      setRecording(true)
      setMicPending(false)
    } catch (e) {
      const err = e as { name?: string; message?: string }
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        setMicError('Microphone permission was denied. Allow it in your browser settings (address bar → site settings → microphone) and try again.')
      } else if (err?.name === 'NotFoundError') {
        setMicError('No microphone was found. Connect a microphone and try again.')
      } else {
        setMicError(`Could not start recording: ${err?.message ?? 'unknown error'}`)
      }
      setMicPending(false)
    }
  }
  const stop = () => {
    mediaRef.current?.stop()
    setRecording(false)
  }
  return (
    <div className="mt-4 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <button type="button" onClick={() => setIndex((i) => Math.max(0, i - 1))} className="text-[13px] text-muted hover:text-fg">
          Prev
        </button>
        <p className="text-[20px] font-semibold">{card.term}</p>
        <button type="button" onClick={() => setIndex((i) => i + 1)} className="text-[13px] text-muted hover:text-fg">
          Next
        </button>
      </div>
      <p className="text-center text-[13px] text-muted">{card.definition}</p>
      <div className="flex flex-wrap justify-center gap-2">
        <button
          type="button"
          onClick={speak}
          className="inline-flex h-9 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[13px] font-medium text-accent"
        >
          <Volume2 className="size-4" /> Listen
        </button>
        {!recording ? (
          <button
            type="button"
            onClick={start}
            disabled={micPending}
            className="inline-flex h-9 items-center gap-1.5 rounded-control bg-surface px-3 text-[13px] font-medium shadow-card disabled:opacity-60"
          >
            <Mic className="size-4" /> {micPending ? 'Requesting…' : 'Record'}
          </button>
        ) : (
          <button
            type="button"
            onClick={stop}
            className="inline-flex h-9 items-center gap-1.5 rounded-control bg-danger px-3 text-[13px] font-medium text-white"
          >
            <Square className="size-4" /> Stop
          </button>
        )}
      </div>
      {ttsError && <p className="text-center text-[12.5px] text-warning">{ttsError}</p>}
      {micPending && <p className="text-center text-[12.5px] text-muted">Requesting microphone access… (allow it in the browser prompt)</p>}
      {micError && <p className="text-center text-[12.5px] text-warning">{micError}</p>}
      {audioUrl && (
        <audio controls src={audioUrl} className="mx-auto mt-2" />
      )}
    </div>
  )
}
