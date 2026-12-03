import { Volume2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'

import { speak } from '../lib/speak'
import { cx } from '../lib/cx'
import { shuffle } from '../components/Summary'

const PHRASES = [
  { ko: '안녕하세요.', en: 'Hello.' },
  { ko: '감사합니다.', en: 'Thank you.' },
  { ko: '이름이 뭐예요?', en: 'What is your name?' },
  { ko: '천천히 말씀해 주세요.', en: 'Please speak slowly.' },
  { ko: '다시 한번 말해 주세요.', en: 'Please say it again.' },
  { ko: '잘 부탁드립니다.', en: 'Please take care of me.' },
  { ko: '오늘 날씨가 좋아요.', en: 'The weather is nice today.' },
  { ko: '저는 학생입니다.', en: 'I am a student.' },
]

export function Listening() {
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<number | null>(null)
  const [score, setScore] = useState(0)
  const [total, setTotal] = useState(0)

  const question = PHRASES[index]
  const options = useMemo(() => shuffle(PHRASES.map((p) => p.ko)), [index])

  useEffect(() => {
    const t = setTimeout(() => speak(question.ko), 400)
    return () => clearTimeout(t)
  }, [index])

  function pick(opt: string) {
    if (picked !== null) return
    setPicked(options.indexOf(opt))
    const correct = opt === question.ko
    if (correct) setScore((s) => s + 1)
    setTotal((t) => t + 1)
  }

  function next() {
    setPicked(null)
    setIndex((i) => (i + 1) % PHRASES.length)
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">Listening practice</h1>
      <p className="mt-2 text-[14.5px] text-muted">Listen and choose the phrase you heard.</p>
      <div className="mt-4 text-[12.5px] text-muted">
        Score: {score} / {total}
      </div>

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          onClick={() => speak(question.ko)}
          className="inline-flex items-center gap-1.5 rounded-control bg-accent-soft px-4 py-2.5 text-[14px] font-medium text-accent"
        >
          <Volume2 className="size-4" /> Replay
        </button>
      </div>

      <div className="mt-6 grid gap-2.5">
        {options.map((opt, i) => {
          const isAnswer = opt === question.ko
          const isPicked = picked === i
          const state = picked === null ? 'idle' : isAnswer ? 'correct' : isPicked ? 'wrong' : 'dim'
          return (
            <button
              key={i}
              type="button"
              onClick={() => pick(opt)}
              disabled={picked !== null}
              className={cx(
                'rounded-[18px] border-2 bg-surface px-4 py-3 text-left text-[15px] shadow-card transition-colors',
                state === 'idle' && 'border-transparent hover:border-accent/50',
                state === 'correct' && 'border-success bg-success-soft',
                state === 'wrong' && 'border-danger bg-danger-soft',
                state === 'dim' && 'border-transparent opacity-50',
              )}
            >
              {opt}
            </button>
          )
        })}
      </div>

      {picked !== null && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={next}
            className="rounded-control bg-accent px-4 py-2 text-[14px] font-medium text-white"
          >
            Next
          </button>
        </div>
      )}
    </div>
  )
}