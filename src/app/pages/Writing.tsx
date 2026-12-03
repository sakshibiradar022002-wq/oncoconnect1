import { Eraser, Eye, EyeOff, RotateCcw, Volume2 } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'

import { cx } from '../lib/cx'
import { speak } from '../lib/speak'


const LETTERS: [string, string][] = [
  ['ㅏ', 'a'],
  ['ㅓ', 'eo'],
  ['ㅗ', 'o'],
  ['ㅜ', 'u'],
  ['ㅡ', 'eu'],
  ['ㅣ', 'i'],
  ['ㄱ', 'g/k'],
  ['ㄴ', 'n'],
  ['ㄷ', 'd/t'],
  ['ㄹ', 'r/l'],
  ['ㅁ', 'm'],
  ['ㅂ', 'b/p'],
  ['ㅅ', 's'],
  ['ㅇ', 'ng'],
  ['ㅈ', 'j'],
  ['ㅎ', 'h'],
  ['가', 'ga'],
  ['나', 'na'],
  ['다', 'da'],
  ['라', 'ra'],
  ['마', 'ma'],
  ['바', 'ba'],
  ['사', 'sa'],
  ['아', 'a'],
]

const WORDS: [string, string][] = [
  ['나', 'I, me'],
  ['너', 'you'],
  ['물', 'water'],
  ['밥', 'rice, meal'],
  ['집', 'house'],
  ['책', 'book'],
  ['사람', 'person'],
  ['친구', 'friend'],
  ['학교', 'school'],
  ['한국', 'Korea'],
  ['시간', 'time'],
  ['사랑', 'love'],
  ['아침', 'morning'],
  ['가방', 'bag'],
  ['음식', 'food'],
  ['날씨', 'weather'],
  ['가족', 'family'],
  ['공부', 'study'],
]

const RULES = [
  'Top to bottom, left to right — the order you read in.',
  'Horizontal stroke first, then the vertical that crosses it (ㅗ before ㅜ’s stem).',
  'Outside in: draw the outer frame, then what sits inside it.',
  'Leave the space for ㅇ and ㅎ until last — it is the closing stroke.',
  'Keep the syllable inside the square; 받침 sits along the bottom edge.',
]

// Expected stroke count per glyph (approximate, standard stroke order).
const STROKE_COUNT: Record<string, number> = {
  'ㅏ': 2, 'ㅓ': 2, 'ㅗ': 2, 'ㅜ': 2, 'ㅡ': 1, 'ㅣ': 1,
  'ㄱ': 2, 'ㄴ': 2, 'ㄷ': 3, 'ㄹ': 5, 'ㅁ': 4, 'ㅂ': 4,
  'ㅅ': 2, 'ㅇ': 1, 'ㅈ': 3, 'ㅎ': 3,
  '가': 4, '나': 4, '다': 5, '라': 7, '마': 6, '바': 6, '사': 4, '아': 3,
}

// Numbered stroke-order description per glyph (1-based).
const STROKE_ORDER: Record<string, string[]> = {
  'ㅏ': ['1. top horizontal (left → right)', '2. vertical stem (top → bottom)'],
  'ㅓ': ['1. vertical stem (top → bottom)', '2. horizontal arm (left → right)'],
  'ㅗ': ['1. horizontal bar (left → right)', '2. vertical stem down'],
  'ㅜ': ['1. horizontal bar (left → right)', '2. vertical stem up'],
  'ㅡ': ['1. horizontal bar (left → right)'],
  'ㅣ': ['1. vertical stroke (top → bottom)'],
  'ㄱ': ['1. horizontal top (left → right)', '2. vertical down from its left end'],
  'ㄴ': ['1. vertical stem (top → bottom)', '2. horizontal foot (left → right)'],
  'ㄷ': ['1. top horizontal', '2. left vertical', '3. bottom horizontal'],
  'ㄹ': ['1. top horizontal', '2. upper-left vertical', '3. middle horizontal', '4. lower-left vertical', '5. bottom horizontal'],
  'ㅁ': ['1. left vertical', '2. top horizontal', '3. right vertical', '4. bottom horizontal'],
  'ㅂ': ['1. left vertical', '2. right vertical', '3. middle horizontal', '4. bottom horizontal'],
  'ㅅ': ['1. left diagonal (top → bottom)', '2. right diagonal (top → bottom)'],
  'ㅇ': ['1. circle, clockwise from the top'],
  'ㅈ': ['1. top horizontal', '2. left diagonal', '3. right diagonal'],
  'ㅎ': ['1. top short stroke', '2. middle horizontal', '3. circle'],
  '가': ['1. ㄱ horizontal', '2. ㄱ vertical', '3. ㅏ horizontal arm', '4. ㅏ vertical stem'],
  '나': ['1. ㄴ vertical', '2. ㄴ horizontal foot', '3. ㅏ horizontal arm', '4. ㅏ vertical stem'],
  '다': ['1. ㄷ top', '2. ㄷ left vertical', '3. ㄷ bottom', '4. ㅏ horizontal arm', '5. ㅏ vertical stem'],
  '라': ['1. ㄹ top horizontal', '2. ㄹ upper-left vertical', '3. ㄹ middle horizontal', '4. ㄹ lower-right vertical', '5. ㄹ bottom horizontal', '6. ㅏ horizontal arm', '7. ㅏ vertical stem'],
  '마': ['1. ㅁ top', '2. ㅁ left vertical', '3. ㅁ right vertical', '4. ㅁ bottom', '5. ㅏ horizontal arm', '6. ㅏ vertical stem'],
  '바': ['1. ㅂ top', '2. ㅂ left vertical', '3. ㅂ right vertical', '4. ㅂ bottom', '5. ㅏ horizontal arm', '6. ㅏ vertical stem'],
  '사': ['1. ㅅ left diagonal', '2. ㅅ right diagonal', '3. ㅏ horizontal arm', '4. ㅏ vertical stem'],
  '아': ['1. ㅇ circle', '2. ㅏ horizontal arm', '3. ㅏ vertical stem'],
}

// Expected stroke guide: start and end point (canvas coords) for each stroke,
// used by the "show stroke order" overlay and for direction validation.
const STROKE_GUIDES: Record<string, { s: [number, number]; e: [number, number] }[]> = {
  'ㅏ': [{ s: [80, 95], e: [160, 95] }, { s: [160, 55], e: [160, 230] }],
  'ㅓ': [{ s: [120, 55], e: [120, 230] }, { s: [120, 160], e: [200, 160] }],
  'ㅗ': [{ s: [95, 145], e: [225, 145] }, { s: [160, 145], e: [160, 220] }],
  'ㅜ': [{ s: [95, 205], e: [225, 205] }, { s: [160, 105], e: [160, 205] }],
  'ㅡ': [{ s: [85, 160], e: [235, 160] }],
  'ㅣ': [{ s: [160, 60], e: [160, 240] }],
  'ㄱ': [{ s: [100, 95], e: [200, 95] }, { s: [100, 95], e: [100, 180] }],
  'ㄴ': [{ s: [100, 60], e: [100, 205] }, { s: [100, 205], e: [200, 205] }],
  'ㄷ': [{ s: [100, 85], e: [220, 85] }, { s: [100, 85], e: [100, 210] }, { s: [100, 210], e: [220, 210] }],
  'ㄹ': [{ s: [100, 80], e: [220, 80] }, { s: [100, 80], e: [100, 130] }, { s: [100, 130], e: [220, 130] }, { s: [220, 130], e: [220, 210] }, { s: [100, 210], e: [220, 210] }],
  'ㅁ': [{ s: [100, 80], e: [100, 215] }, { s: [100, 80], e: [220, 80] }, { s: [220, 80], e: [220, 215] }, { s: [100, 215], e: [220, 215] }],
  'ㅂ': [{ s: [100, 80], e: [100, 215] }, { s: [220, 80], e: [220, 215] }, { s: [100, 140], e: [220, 140] }, { s: [100, 215], e: [220, 215] }],
  'ㅅ': [{ s: [125, 80], e: [100, 210] }, { s: [195, 80], e: [220, 210] }],
  'ㅇ': [{ s: [160, 80], e: [160, 80] }],
  'ㅈ': [{ s: [100, 90], e: [220, 90] }, { s: [100, 115], e: [160, 210] }, { s: [220, 115], e: [160, 210] }],
  'ㅎ': [{ s: [120, 90], e: [200, 90] }, { s: [100, 160], e: [220, 160] }, { s: [160, 120], e: [160, 120] }],
  '가': [{ s: [100, 90], e: [200, 90] }, { s: [100, 90], e: [100, 180] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '나': [{ s: [100, 60], e: [100, 205] }, { s: [100, 205], e: [200, 205] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '다': [{ s: [100, 85], e: [220, 85] }, { s: [100, 85], e: [100, 210] }, { s: [100, 210], e: [220, 210] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '라': [{ s: [100, 80], e: [220, 80] }, { s: [100, 80], e: [100, 130] }, { s: [100, 130], e: [220, 130] }, { s: [220, 130], e: [220, 210] }, { s: [100, 210], e: [220, 210] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '마': [{ s: [100, 80], e: [100, 215] }, { s: [100, 80], e: [220, 80] }, { s: [220, 80], e: [220, 215] }, { s: [100, 215], e: [220, 215] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '바': [{ s: [100, 80], e: [100, 215] }, { s: [220, 80], e: [220, 215] }, { s: [100, 140], e: [220, 140] }, { s: [100, 215], e: [220, 215] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '사': [{ s: [125, 80], e: [100, 210] }, { s: [195, 80], e: [220, 210] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
  '아': [{ s: [160, 80], e: [160, 80] }, { s: [170, 95], e: [230, 95] }, { s: [170, 55], e: [170, 230] }],
}

function expectedStrokes(glyph: string): number {
  if (STROKE_GUIDES[glyph]) return STROKE_GUIDES[glyph].length
  return [...glyph].reduce((n, ch) => n + (STROKE_GUIDES[ch]?.length ?? STROKE_COUNT[ch] ?? 0), 0)
}

type Point = { x: number; y: number }
const SIZE = 320

export function Writing() {
  const [set, setSet] = useState<'letters' | 'words'>('letters')
  const [mode, setMode] = useState<'trace' | 'dictation'>('trace')
  const [index, setIndex] = useState(0)
  const [ghost, setGhost] = useState(true)
  const [quiz, setQuiz] = useState(false)
  const [revealed, setRevealed] = useState(false)
  const [strokes, setStrokes] = useState<Point[][]>([])
  const advancedRef = useRef(false)
  const clearedRef = useRef(false)
  const drawing = useRef(false)
  const canvas = useRef<HTMLCanvasElement | null>(null)

  const list = set === 'letters' ? LETTERS : WORDS
  const [glyph, roman] = list[index % list.length]

  const draw = useCallback(() => {
    const ctx = canvas.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, SIZE, SIZE)
    // Light grid for alignment.
    ctx.strokeStyle = 'rgba(120,120,130,0.12)'
    ctx.lineWidth = 1
    const grid = SIZE / 8
    ctx.beginPath()
    for (let i = 1; i < 8; i++) {
      ctx.moveTo(i * grid, 0)
      ctx.lineTo(i * grid, SIZE)
      ctx.moveTo(0, i * grid)
      ctx.lineTo(SIZE, i * grid)
    }
    ctx.stroke()
    // Center cross (stronger).
    ctx.strokeStyle = 'rgba(120,120,130,0.3)'
    ctx.beginPath()
    ctx.moveTo(SIZE / 2, 0)
    ctx.lineTo(SIZE / 2, SIZE)
    ctx.moveTo(0, SIZE / 2)
    ctx.lineTo(SIZE, SIZE / 2)
    ctx.stroke()
    if (ghost && (!quiz || revealed)) {
      ctx.fillStyle = 'rgba(120,120,130,0.26)'
      ctx.font = `${SIZE * 0.72}px "Malgun Gothic", "Apple SD Gothic Neo", sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(glyph, SIZE / 2, SIZE / 2 + 8)
    }
    ctx.strokeStyle = '#2f5bff'
    ctx.lineWidth = 12
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const stroke of strokes) {
      ctx.beginPath()
      stroke.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)))
      if (stroke.length === 1) ctx.lineTo(stroke[0].x + 0.1, stroke[0].y)
      ctx.stroke()
    }

    // Number each drawn stroke at its start point.
    ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    strokes.forEach((stroke, i) => {
      if (stroke.length === 0) return
      const p = stroke[0]
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#2f5bff'
      ctx.lineWidth = 1.5
      ctx.stroke()
      ctx.fillStyle = '#2f5bff'
      ctx.fillText(String(i + 1), p.x, p.y + 0.5)
    })

    // Number each drawn stroke at its start point (already drawn above).
  }, [ghost, glyph, strokes])

  useEffect(() => {
    draw()
  }, [draw])

  useEffect(() => {
    setStrokes([])
    setRevealed(false)
    advancedRef.current = false
    clearedRef.current = false
  }, [glyph, set, quiz, mode])

  useEffect(() => {
    speak(glyph)
  }, [glyph])

  // Stroke detection + auto-advance: when the stroke count matches and every
  // stroke has real length (not just a tap), play the pronunciation and move
  // on to the next glyph after a short pause.
  useEffect(() => {
    const expected = expectedStrokes(glyph)
    const drawn = strokes.length
    const guides = STROKE_GUIDES[glyph] ?? []
    let orderWrong = false
    if (drawn > 0 && drawn === expected && guides.length === drawn) {
      orderWrong = strokes.some((s, i) => {
        const g = guides[i]
        if (!g || s.length < 2) return true
        const start = s[0]
        const end = s[s.length - 1]
        const posOk = Math.hypot(start.x - g.s[0], start.y - g.s[1]) <= 150
        const gv = { x: g.e[0] - g.s[0], y: g.e[1] - g.s[1] }
        const sv = { x: end.x - start.x, y: end.y - start.y }
        const gLen = Math.hypot(gv.x, gv.y)
        const sLen = Math.hypot(sv.x, sv.y)
        let dirOk = true
        if (gLen > 0 && sLen > 0) {
          const cos = (gv.x * sv.x + gv.y * sv.y) / (gLen * sLen)
          dirOk = cos > 0.3
        }
        return !posOk || !dirOk
      })
    }
    const neat = drawn > 0 && strokes.every((s) => s.length >= 2)
    if (drawn > 0 && drawn === expected && neat && !orderWrong && !advancedRef.current) {
      advancedRef.current = true
      speak(glyph)
      const t = setTimeout(() => {
        setIndex((i) => (i + 1) % list.length)
      }, 1400)
      return () => clearTimeout(t)
    }
  }, [strokes, glyph, list.length])

  // If a wrong attempt is completed, clear the canvas after a short pause so
  // the learner can try again from scratch.
  useEffect(() => {
    const expected = expectedStrokes(glyph)
    const drawn = strokes.length
    if (drawn === 0) {
      clearedRef.current = false
      return
    }
    const tooMany = drawn > expected
    const guides = STROKE_GUIDES[glyph] ?? []
    let orderWrong = false
    if (drawn > 0 && drawn === expected && guides.length === drawn) {
      orderWrong = strokes.some((s, i) => {
        const g = guides[i]
        if (!g || s.length < 2) return true
        const start = s[0]
        const end = s[s.length - 1]
        const posOk = Math.hypot(start.x - g.s[0], start.y - g.s[1]) <= 150
        const gv = { x: g.e[0] - g.s[0], y: g.e[1] - g.s[1] }
        const sv = { x: end.x - start.x, y: end.y - start.y }
        const gLen = Math.hypot(gv.x, gv.y)
        const sLen = Math.hypot(sv.x, sv.y)
        let dirOk = true
        if (gLen > 0 && sLen > 0) {
          const cos = (gv.x * sv.x + gv.y * sv.y) / (gLen * sLen)
          dirOk = cos > 0.3
        }
        return !posOk || !dirOk
      })
    }
    const neat = strokes.every((s) => s.length >= 2)
    const wrong = tooMany || (drawn === expected && (!neat || orderWrong))
    if (wrong && !clearedRef.current) {
      clearedRef.current = true
      const t = setTimeout(() => {
        setStrokes([])
        clearedRef.current = false
      }, 1200)
      return () => clearTimeout(t)
    }
    if (!wrong) clearedRef.current = false
  }, [strokes, glyph])

  function point(event: React.PointerEvent<HTMLCanvasElement>): Point {
    const target = (event.currentTarget ?? canvas.current) as HTMLCanvasElement | null
    const rect = target?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return { x: ((event.clientX - rect.left) / rect.width) * SIZE, y: ((event.clientY - rect.top) / rect.height) * SIZE }
  }

  return (
    <div>
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">Handwriting</p>
      <h1 className="mt-1 text-[26px] font-bold tracking-[-0.02em]">Writing lab</h1>
      <p className="mt-1 max-w-2xl text-[14.5px] text-muted">
        Trace the ghost, then switch it off and write the syllable from memory. Strokes are straightened when the
        direction is right; wrong strokes are cleared so you can try again.
      </p>

      <div className="mt-5 grid gap-5 lg:grid-cols-[320px_1fr]">
        <div>
          <div className="flex items-center gap-1 rounded-control bg-surface p-1 shadow-card">
            {(['letters', 'words'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setSet(key)
                  setIndex(0)
                }}
                className={cx(
                  'h-8 flex-1 rounded-[7px] text-[13px] font-medium transition-colors',
                  set === key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg',
                )}
              >
                {key === 'letters' ? 'Letters' : 'Words'}
              </button>
            ))}
          </div>

          <div className="mt-2 flex items-center gap-1 rounded-control bg-surface p-1 shadow-card">
            {(['trace', 'dictation'] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => { setMode(key); setRevealed(false); setStrokes([]) }}
                className={cx(
                  'h-8 flex-1 rounded-[7px] text-[13px] font-medium transition-colors',
                  mode === key ? 'bg-accent-soft text-accent' : 'text-muted hover:text-fg',
                )}
              >
                {key === 'trace' ? 'Trace' : 'Dictation'}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => { setQuiz((q) => !q); setRevealed(false); setStrokes([]) }}
              className={cx(
                'inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-control text-[13px] font-medium shadow-card',
                quiz ? 'bg-accent text-white' : 'bg-surface',
              )}
            >
              {quiz ? 'Quiz mode on' : 'Quiz mode'}
            </button>
            <button
              type="button"
              onClick={() => setIndex(Math.floor(Math.random() * list.length))}
              className="inline-flex h-9 items-center justify-center gap-2 rounded-control bg-surface px-3 text-[13px] font-medium shadow-card"
            >
              Shuffle
            </button>
          </div>

          <div className="mt-3 overflow-hidden rounded-card bg-surface shadow-card">
            <canvas
              ref={canvas}
              width={SIZE}
              height={SIZE}
              className="block w-full touch-none"
              onPointerDown={(e) => {
                drawing.current = true
                const target = e.currentTarget
                try { target.setPointerCapture(e.pointerId) } catch {}
                const p = point(e)
                setStrokes((s) => [...s, [p]])
              }}
              onPointerMove={(e) => {
                if (!drawing.current) return
                const p = point(e)
                setStrokes((s) => {
                  if (s.length === 0) return s
                  const copy = s.slice()
                  copy[copy.length - 1] = [...copy[copy.length - 1], p]
                  return copy
                })
              }}
              onPointerUp={() => {
                drawing.current = false
              }}
              onPointerLeave={() => {
                drawing.current = false
              }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setGhost((g) => !g)}
              className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-control bg-surface text-[13px] font-medium shadow-card"
            >
              {ghost ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              {ghost ? 'Hide guide' : 'Show guide'}
            </button>
            <button
              type="button"
              onClick={() => setStrokes([])}
              className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-control bg-surface text-[13px] font-medium shadow-card"
            >
              <Eraser className="size-4" /> Clear
            </button>
          </div>
        </div>

        <div>
          <div className="rounded-card bg-surface p-5 shadow-card">
            <div className="flex flex-wrap items-baseline gap-3">
                              {(quiz || mode === 'dictation') && !revealed ? (
                  <span className="text-[22px] font-semibold leading-none text-accent">
                    {mode === 'dictation' ? 'Write what you heard' : `Write: ${roman}`}
                  </span>
                ) : (
                <span className="text-[54px] font-semibold leading-none">{glyph}</span>
              )}
              <span className="text-[14px] text-muted">{roman}</span>
              <button
                type="button"
                onClick={() => speak(glyph)}
                className="inline-flex h-8 items-center gap-1.5 rounded-control bg-surface px-2.5 text-[12.5px] font-medium text-muted shadow-card hover:text-fg"
                aria-label="Play pronunciation"
              >
                <Volume2 className="size-3.5" /> Listen
              </button>
              {(quiz || mode === 'dictation') && !revealed && (
                <button
                  type="button"
                  onClick={() => setRevealed(true)}
                  className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[12.5px] font-medium text-accent"
                >
                  Reveal
                </button>
              )}
              {(!(quiz || mode === 'dictation') || revealed) && (
                <button
                  type="button"
                  onClick={() => setIndex((i) => (i + 1) % list.length)}
                  className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-control bg-accent-soft px-3 text-[12.5px] font-medium text-accent"
                >
                  <RotateCcw className="size-3.5" /> Next
                </button>
              )}
            </div>
            <p className="mt-3 text-[13px] text-muted">
              {index + 1} of {list.length}
            </p>

            {(() => {
              const expected = expectedStrokes(glyph)
              const drawn = strokes.length
              if (expected === undefined) return null
              const guides = STROKE_GUIDES[glyph] ?? []
              let orderWrong = false
              if (drawn > 0 && drawn === expected && guides.length === drawn) {
                orderWrong = strokes.some((s, i) => {
                  const g = guides[i]
                  if (!g || s.length < 2) return true
                  const start = s[0]
                  const end = s[s.length - 1]
                  const posOk = Math.hypot(start.x - g.s[0], start.y - g.s[1]) <= 150
                  // Direction check: stroke vector should align with guide vector.
                  const gv = { x: g.e[0] - g.s[0], y: g.e[1] - g.s[1] }
                  const sv = { x: end.x - start.x, y: end.y - start.y }
                  const gLen = Math.hypot(gv.x, gv.y)
                  const sLen = Math.hypot(sv.x, sv.y)
                  let dirOk = true
                  if (gLen > 0 && sLen > 0) {
                    const cos = (gv.x * sv.x + gv.y * sv.y) / (gLen * sLen)
                    dirOk = cos > 0.3
                  }
                  return !posOk || !dirOk
                })
              }
              const neat = drawn > 0 && strokes.every((s) => s.length >= 2)
              const ok = drawn === expected && drawn > 0 && neat && !orderWrong
              const tooMany = drawn > expected
              return (
                <div
                  className={cx(
                    'mt-2 rounded-control px-3 py-2 text-[13px] font-medium',
                    drawn === 0
                      ? 'bg-raised text-muted'
                      : ok
                        ? 'bg-success-soft text-success'
                        : tooMany
                          ? 'bg-danger-soft text-danger'
                          : 'bg-warning-soft text-warning',
                  )}
                >
                  Strokes: {drawn} / {expected} expected
                  {drawn === 0
                    ? ' — start drawing'
                    : ok
                      ? ' · looks right, advancing…'
                      : orderWrong
                        ? ' · wrong stroke order/direction — try again'
                        : tooMany
                          ? ' · too many strokes — try again'
                          : ' · keep going'}
                </div>
              )
            })()}

            {STROKE_ORDER[glyph] && (
              <div className="mt-3 rounded-control bg-raised/60 p-3">
                <p className="text-[12px] font-semibold text-fg">Stroke order</p>
                <ol className="mt-1.5 list-decimal space-y-0.5 pl-4 text-[12.5px] text-muted">
                  {STROKE_ORDER[glyph].map((s) => (
                    <li key={s}>{s.replace(/^\d+\.\s*/, '')}</li>
                  ))}
                </ol>
                <p className="mt-2 text-[11.5px] text-faint">
                  Follow these in order; the numbered badges on your strokes track your progress.
                </p>
              </div>
            )}
            <div className="mt-3 grid grid-cols-1 gap-1.5">
              {list.map(([char, label], i) => (
                <button
                  key={`${char}-${i}`}
                  type="button"
                  onClick={() => setIndex(i)}
                  className={cx(
                    'flex h-8 items-center justify-between rounded-[7px] px-2.5 text-[14px] transition-colors',
                    i === index ? 'bg-accent-soft text-accent' : 'hover:bg-raised',
                  )}
                >
                  <span>{char}</span>
                  <span className="text-[11.5px] text-muted">{label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="mt-3 rounded-card bg-surface p-5 shadow-card">
            <h2 className="text-[15px] font-semibold">Stroke order rules</h2>
            <ul className="mt-2 grid gap-1.5 text-[13.5px] leading-relaxed text-muted">
              {RULES.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-accent">·</span>
                  {rule}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-[12.5px] text-faint">
              Syllable blocks are written consonant, vowel, then 받침 — never in Latin letter order.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
