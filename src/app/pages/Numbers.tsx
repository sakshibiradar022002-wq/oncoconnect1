import { useMemo, useState } from 'react'
import { Link } from 'react-router'

const SINO_DIGITS = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구']
const NATIVE_ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉']
const NATIVE_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔']

/** Sino-Korean reading for 0–9999, with the 1s place fully spelled out. */
function sinoGroup(n: number): string {
  let out = ''
  const th = Math.floor(n / 1000)
  const h = Math.floor((n % 1000) / 100)
  const t = Math.floor((n % 100) / 10)
  const u = n % 10
  if (th) out += (th > 1 ? SINO_DIGITS[th] : '') + '천'
  if (h) out += (h > 1 ? SINO_DIGITS[h] : '') + '백'
  if (t) out += (t > 1 ? SINO_DIGITS[t] : '') + '십'
  if (u) out += SINO_DIGITS[u]
  return out
}

/** Sino-Korean reading of any non-negative integer up to 99,999,999. */
export function sino(num: number): string {
  if (num === 0) return '영'
  const parts: string[] = []
  const eok = Math.floor(num / 100000000)
  const man = Math.floor((num % 100000000) / 10000)
  const rest = num % 10000
  if (eok) parts.push((eok === 1 ? '일' : sinoGroup(eok)) + '억')
  if (man) parts.push((man === 1 ? '' : sinoGroup(man)) + '만')
  if (rest) parts.push(sinoGroup(rest))
  return parts.join('')
}

/** Native Korean reading for 1–99 (the range native numbers are used in speech). */
export function native(num: number): string {
  if (num < 1 || num > 99) return ''
  if (num < 10) return NATIVE_ONES[num]
  const t = Math.floor(num / 10)
  const u = num % 10
  return NATIVE_TENS[t] + NATIVE_ONES[u]
}

/** Place-value pieces, so the page can show how a number is assembled. */
function pieces(n: number): { label: string; reading: string }[] {
  const out: { label: string; reading: string }[] = []
  const th = Math.floor(n / 1000)
  const h = Math.floor((n % 1000) / 100)
  const t = Math.floor((n % 100) / 10)
  const u = n % 10
  if (th) out.push({ label: `${th} × 1000`, reading: sino(th * 1000) })
  if (h) out.push({ label: `${h} × 100`, reading: sino(h * 100) })
  if (t) out.push({ label: `${t} × 10`, reading: sino(t * 10) })
  if (u) out.push({ label: `${u} × 1`, reading: sino(u) })
  return out
}

const SINO_ONES: [string, string][] = [
  ['1', '일'], ['2', '이'], ['3', '삼'], ['4', '사'], ['5', '오'],
  ['6', '육'], ['7', '칠'], ['8', '팔'], ['9', '구'], ['10', '십'],
]
const SINO_TENS: [string, string][] = [
  ['20', '이십'], ['30', '삼십'], ['40', '사십'], ['50', '오십'],
  ['60', '육십'], ['70', '칠십'], ['80', '팔십'], ['90', '구십'], ['100', '백'],
]
const NATIVE_BASE: [string, string][] = [
  ['1', '하나'], ['2', '둘'], ['3', '셋'], ['4', '넷'], ['5', '다섯'],
  ['6', '여섯'], ['7', '일곱'], ['8', '여덟'], ['9', '아홉'], ['10', '열'],
]
const NATIVE_TENS_TABLE: [string, string][] = [
  ['20', '스물'], ['30', '서른'], ['40', '마흔'], ['50', '쉰'],
  ['60', '예순'], ['70', '일흔'], ['80', '여든'], ['90', '아흔'], ['99', '아흔아홉'],
]

function shuffle<T>(items: T[]): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

function Table({ rows, title }: { rows: [string, string][]; title: string }) {
  return (
    <div className="rounded-card bg-surface p-5 shadow-card">
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">{title}</p>
      <div className="mt-3 grid grid-cols-5 gap-1.5">
        {rows.map(([n, ko]) => (
          <div key={n} className="rounded-[10px] bg-raised px-1 py-2 text-center">
            <p className="text-[11px] tabular-nums text-faint">{n}</p>
            <p className="mt-0.5 text-[14px] font-medium">{ko}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

export function Numbers() {
  const [raw, setRaw] = useState('1234')
  const [drill, setDrill] = useState(() => Math.floor(Math.random() * 99) + 1)
  const [picked, setPicked] = useState<string | null>(null)

  const value = Math.max(0, Math.min(99999999, Math.floor(Number(raw) || 0)))
  const options = useMemo(() => {
    const correct = sino(drill)
    const wrong = new Set<string>()
    const candidates = [drill + 1, drill - 1, drill + 10, drill - 10, drill + 100, drill - 100, drill * 10, Math.floor(drill / 10)]
    for (const n of candidates) {
      if (n > 0 && n <= 9999) wrong.add(sino(n))
    }
    const distractors = shuffle([...wrong].filter((w) => w !== correct)).slice(0, 3)
    return shuffle([correct, ...distractors])
  }, [drill])

  const nextDrill = () => {
    setPicked(null)
    setDrill(Math.floor(Math.random() * 999) + 1)
  }

  return (
    <div className="max-w-3xl">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Reference</p>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">Numbers</h1>
      <p className="mt-2 text-[14.5px] text-muted">
        Korean uses two number systems. Learn both, then build any number from its place values.
      </p>

      <section className="mt-8 grid gap-3 sm:grid-cols-2">
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-[15px] font-semibold">Sino-Korean · 일, 이, 삼</h2>
          <p className="mt-1 text-[13px] text-muted">
            Dates, money, phone numbers, minutes, floors, and every number above 100.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Table rows={SINO_ONES} title="1–10" />
            <Table rows={SINO_TENS} title="Tens & 100" />
          </div>
        </div>
        <div className="rounded-card bg-surface p-5 shadow-card">
          <h2 className="text-[15px] font-semibold">Native Korean · 하나, 둘, 셋</h2>
          <p className="mt-1 text-[13px] text-muted">
            Counting things, people, age, and hours. Only goes up to 99.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Table rows={NATIVE_BASE} title="1–10" />
            <Table rows={NATIVE_TENS_TABLE} title="Tens" />
          </div>
        </div>
      </section>

      <section className="mt-8 rounded-card bg-surface p-5 shadow-card">
        <h2 className="text-[15px] font-semibold">Building 1–99</h2>
        <p className="mt-1 text-[13.5px] text-muted">
          Say the tens, then the ones. 21 is 이십일 (sino) or 스물하나 (native). Tens never take a hyphen.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {[11, 15, 20, 21, 34, 57, 68, 90, 99].map((n) => (
            <span key={n} className="rounded-control bg-raised px-3 py-1.5 text-[13px]">
              <span className="tabular-nums text-faint">{n}</span>
              <span className="ml-2 font-medium">{sino(n)}</span>
              <span className="ml-2 text-muted">{native(n)}</span>
            </span>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-card bg-surface p-5 shadow-card">
        <h2 className="text-[15px] font-semibold">Building 3- and 4-digit numbers</h2>
        <p className="mt-1 text-[13.5px] text-muted">
          Read thousands, then hundreds, then tens, then ones. Drop the 일 before 백, 천 and 십 — 100 is 백, not 일백.
        </p>
        <div className="mt-4 grid gap-2">
          {[
            { n: 123, note: '1 hundred + 2 tens + 3' },
            { n: 305, note: '3 hundreds + 0 tens + 5 — the zero is silent' },
            { n: 1000, note: '1 thousand — no 일' },
            { n: 1234, note: '1 thousand + 2 hundreds + 3 tens + 4' },
            { n: 2026, note: 'the year: 이천 이십육' },
            { n: 10000, note: '10,000 is its own word: 만' },
          ].map(({ n, note }) => (
            <div key={n} className="grid grid-cols-[74px_1fr] items-center gap-3 rounded-control bg-raised px-3 py-2">
              <span className="text-[15px] font-semibold tabular-nums">{n.toLocaleString()}</span>
              <span>
                <span className="text-[15px] font-medium">{sino(n)}</span>
                <span className="ml-2 text-[12.5px] text-muted">{note}</span>
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-card bg-fg p-5 text-white shadow-float">
        <h2 className="text-[15px] font-semibold">Type a number</h2>
        <p className="mt-1 text-[13px] text-white/60">Any number from 0 to 99,999,999.</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={99999999}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            className="h-11 w-40 rounded-control bg-white/10 px-3 text-[16px] font-semibold text-white outline-none ring-white/20 focus:ring-2"
          />
          <span className="text-[13px] text-white/50">→</span>
          <span className="text-[22px] font-bold tracking-tight">{sino(value)}</span>
        </div>
        {value > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {pieces(value).map((p) => (
              <span key={p.label} className="rounded-full bg-white/10 px-2.5 py-1 text-[12px]">
                <span className="tabular-nums text-white/50">{p.label}</span>
                <span className="ml-1.5">{p.reading}</span>
              </span>
            ))}
          </div>
        )}
      </section>

      <section className="mt-8 rounded-card bg-surface p-5 shadow-card">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-[15px] font-semibold">Practice</h2>
          <button type="button" onClick={nextDrill} className="text-[13px] font-medium text-accent">
            New number
          </button>
        </div>
        <p className="mt-1 text-[13px] text-muted">How do you read this number in Sino-Korean?</p>
        <p className="mt-4 text-[34px] font-bold tabular-nums">{drill.toLocaleString()}</p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {options.map((opt) => {
            const state = picked === null ? 'idle' : opt === sino(drill) ? 'right' : opt === picked ? 'wrong' : 'idle'
            return (
              <button
                key={opt}
                type="button"
                disabled={picked !== null}
                onClick={() => setPicked(opt)}
                className={
                  'rounded-control px-4 py-2.5 text-left text-[15px] font-medium transition-colors ' +
                  (state === 'right'
                    ? 'bg-accent-soft text-accent'
                    : state === 'wrong'
                      ? 'bg-warning-soft text-warning'
                      : 'bg-raised hover:bg-accent-soft/60')
                }
              >
                {opt}
              </button>
            )
          })}
        </div>
        {picked !== null && (
          <p className="mt-3 text-[13.5px] text-muted">
            {picked === sino(drill) ? 'Correct. ' : `Not quite — it is ${sino(drill)}. `}
            <button type="button" onClick={nextDrill} className="font-medium text-accent">
              Next
            </button>
          </p>
        )}
      </section>

      <p className="mt-8 text-[13.5px] text-muted">
        Want these in your spaced repetition? They live in{' '}
        <Link to="/" className="font-medium text-accent">
          Level 1 · Numbers, age & dates
        </Link>
        .
      </p>
    </div>
  )
}
