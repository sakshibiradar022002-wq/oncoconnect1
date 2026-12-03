import { Mic, Square, Volume2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { speak } from '../lib/speak'

const PHRASES = [
  '안녕하세요.',
  '만나서 반갑습니다.',
  '이름이 뭐예요?',
  '한국어를 배우고 있어요.',
  '천천히 말씀해 주세요.',
  '다시 한번 말해 주세요.',
  '감사합니다.',
  '잘 부탁드립니다.',
  '오늘 날씨가 좋아요.',
  '저는 학생입니다.',
]

export function Speaking() {
  const [index, setIndex] = useState(0)
  const [recording, setRecording] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<string>('')
  const [listening, setListening] = useState(false)
  const [score, setScore] = useState<number | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const recognitionRef = useRef<any>(null)
  const chunksRef = useRef<Blob[]>([])

  useEffect(() => {
    setAudioUrl(null)
    setTranscript('')
    setScore(null)
  }, [index])

  const phrase = PHRASES[index]

  async function startRecording() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data)
      }
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' })
        const url = URL.createObjectURL(blob)
        setAudioUrl(url)
        stream.getTracks().forEach((t) => t.stop())
      }
      recorder.start()
      recorderRef.current = recorder
      setRecording(true)
    } catch {
      /* mic denied */
    }
  }

  function stopRecording() {
    recorderRef.current?.stop()
    setRecording(false)
  }

  function startListening() {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    if (!SR) {
      setTranscript('Speech recognition not supported in this browser.')
      return
    }
    const rec = new SR()
    rec.lang = 'ko-KR'
    rec.interimResults = false
    rec.maxAlternatives = 1
    rec.onstart = () => setListening(true)
    rec.onend = () => setListening(false)
    rec.onerror = () => setListening(false)
    rec.onresult = (e: any) => {
      const said = e.results?.[0]?.[0]?.transcript ?? ''
      setTranscript(said)
      // Simple similarity: normalize and compare.
      const a = phrase.replace(/\s/g, '')
      const b = said.replace(/\s/g, '')
      let matches = 0
      for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] === b[i]) matches++
      const sim = a.length ? Math.round((matches / a.length) * 100) : 0
      setScore(sim)
    }
    recognitionRef.current = rec
    rec.start()
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-[26px] font-bold tracking-[-0.02em]">Speaking practice</h1>
      <p className="mt-2 text-[14.5px] text-muted">Shadow the phrase: listen, record yourself, then compare.</p>

      <div className="mt-6 rounded-card bg-surface p-6 text-center shadow-card">
        <p className="text-[28px] font-bold">{phrase}</p>
        <div className="mt-4 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => speak(phrase)}
            className="inline-flex items-center gap-1.5 rounded-control bg-accent-soft px-3 py-2 text-[13.5px] font-medium text-accent"
          >
            <Volume2 className="size-4" /> Listen
          </button>
          {!recording ? (
            <button
              type="button"
              onClick={startRecording}
              className="inline-flex items-center gap-1.5 rounded-control bg-surface px-3 py-2 text-[13.5px] font-medium shadow-card"
            >
              <Mic className="size-4" /> Record
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex items-center gap-1.5 rounded-control bg-danger-soft px-3 py-2 text-[13.5px] font-medium text-danger"
            >
              <Square className="size-4" /> Stop
            </button>
          )}
        </div>
        {audioUrl && (
          <div className="mt-4">
            <audio controls src={audioUrl} className="w-full" />
          </div>
        )}
        <div className="mt-4 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={startListening}
            disabled={listening}
            className="inline-flex items-center gap-1.5 rounded-control bg-accent-soft px-3 py-2 text-[13.5px] font-medium text-accent disabled:opacity-50"
          >
            {listening ? 'Listening…' : 'Say it (pronunciation check)'}
          </button>
          {transcript && (
            <p className="text-[13px] text-muted">
              You said: {transcript}
              {score !== null && (
                <span className="ml-2 font-semibold text-accent">{score}% match</span>
              )}
            </p>
          )}
        </div>
      </div>

      <div className="mt-4 flex justify-between">
        <button
          type="button"
          disabled={index === 0}
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          className="rounded-control px-3 py-2 text-[13.5px] text-muted disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-[12.5px] text-muted">
          {index + 1} / {PHRASES.length}
        </span>
        <button
          type="button"
          disabled={index === PHRASES.length - 1}
          onClick={() => setIndex((i) => Math.min(PHRASES.length - 1, i + 1))}
          className="rounded-control px-3 py-2 text-[13.5px] text-muted disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  )
}