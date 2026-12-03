import { useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { Button } from '../components/ui'

type Q = { level: number; prompt: string; options: string[]; answer: number }

const QUESTIONS: Q[] = [
  { level: 1, prompt: 'Choose the reading of ㅏ', options: ['a', 'eo', 'o', 'u'], answer: 0 },
  { level: 1, prompt: 'What does 안녕하세요 mean?', options: ['goodbye', 'hello', 'thank you', 'sorry'], answer: 1 },
  { level: 1, prompt: 'How do you say "I" (casual)?', options: ['나', '너', '우리', '저'], answer: 0 },
  { level: 1, prompt: 'What is 3 in Korean (native)?', options: ['삼', '셋', '셋째', '세'], answer: 1 },
  { level: 2, prompt: 'Meaning of -을 거예요', options: ['past', 'future intention', 'request', 'permission'], answer: 1 },
  { level: 2, prompt: 'Choose the honorific form of "eat"', options: ['먹다', '먹어요', '드시다', '먹었어요'], answer: 2 },
  { level: 2, prompt: 'Meaning of -지만', options: ['because', 'although', 'if', 'so that'], answer: 1 },
  { level: 2, prompt: 'Which particle marks the topic?', options: ['이/가', '을/를', '은/는', '에'], answer: 2 },
  { level: 3, prompt: 'Indirect quotation (statement) ending', options: ['-다고', '-자고', '-냐고', '-라고'], answer: 0 },
  { level: 3, prompt: 'Meaning of -던', options: ['future', 'recollection / past progressive', 'request', 'conjecture'], answer: 1 },
  { level: 3, prompt: 'Passive of 먹다', options: ['먹이다', '먹히다', '먹게 하다', '먹어지다'], answer: 1 },
  { level: 3, prompt: 'Causative of 보다', options: ['보이다', '보게 하다', '보히다', '보아지다'], answer: 1 },
  { level: 4, prompt: 'Meaning of -더니', options: ['because', 'although', 'I noticed that, and then', 'if'], answer: 2 },
  { level: 4, prompt: 'Formal written style ending', options: ['-ㅂ니다', '-다', '-아요', '-지'], answer: 1 },
  { level: 4, prompt: 'Which expresses regret?', options: ['-을 뻔하다', '-게 되다', '-아/어 버리다', '-는 중이다'], answer: 0 },
  { level: 5, prompt: 'Meaning of -기는커녕', options: ['not only... but', 'far from... in fact opposite', 'as soon as', 'even if'], answer: 1 },
  { level: 5, prompt: 'Advanced nominalization suffix', options: ['-기', '-음/ㅁ', '-는 것', 'all of these'], answer: 3 },
  { level: 5, prompt: 'Academic conjecture ending', options: ['-을 것이다', '-는 것 같다', '-을 듯하다', '-는 모양이다'], answer: 2 },
]

function placementFromScore(score: number, total: number): number {
  const ratio = score / total
  if (ratio >= 0.85) return 5
  if (ratio >= 0.65) return 4
  if (ratio >= 0.45) return 3
  if (ratio >= 0.25) return 2
  return 1
}

export function Placement() {
  const [i, setI] = useState(0)
  const [score, setScore] = useState(0)
  const [done, setDone] = useState(false)
  const navigate = useNavigate()

  const q = QUESTIONS[i]
  const pick = (idx: number) => {
    if (idx === q.answer) setScore((s) => s + 1)
    if (i + 1 >= QUESTIONS.length) setDone(true)
    else setI(i + 1)
  }

  const finish = () => {
    const level = placementFromScore(score, QUESTIONS.length)
    localStorage.setItem('sori_placement', String(level))
    navigate('/')
  }

  if (done) {
    const level = placementFromScore(score, QUESTIONS.length)
    return (
      <div className="mx-auto max-w-xl text-center">
        <h1 className="text-[28px] font-bold">Placement result</h1>
        <p className="mt-3 text-[16px] text-muted">
          You scored {score} / {QUESTIONS.length}. Recommended starting level: {level}.
        </p>
        <p className="mt-1 text-[13.5px] text-muted">
          Units before this level will be unlocked so you can skip ahead.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Button onClick={finish}>Apply and go to course</Button>
          <Link to="/" className="inline-flex h-9 items-center rounded-control px-3 text-[14px] text-muted hover:text-fg">
            Skip
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-auto max-w-xl">
      <p className="text-[12px] font-semibold uppercase tracking-[0.14em] text-accent">
        Question {i + 1} of {QUESTIONS.length}
      </p>
      <h1 className="mt-2 text-[22px] font-bold">{q.prompt}</h1>
      <div className="mt-6 flex flex-col gap-2">
        {q.options.map((opt, idx) => (
          <button
            key={idx}
            onClick={() => pick(idx)}
            className="rounded-card bg-surface px-5 py-3 text-left text-[15px] shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
          >
            {opt}
          </button>
        ))}
      </div>
    </div>
  )
}
