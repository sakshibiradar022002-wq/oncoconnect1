// Shared Korean text-to-speech helper. Uses the server-side /api/tts proxy
// (Google Translate TTS) as the default so every learner hears the same,
// consistent pronunciation — including batchim and sound-change rules —
// regardless of which Korean voices their OS happens to have. Falls back to
// an installed Korean Web Speech voice only if the server proxy is unavailable.
let cachedAudio: HTMLAudioElement | null = null

export async function speak(text: string): Promise<void> {
  if (typeof window === 'undefined' || !text.trim()) return
  const cleaned = text.trim().slice(0, 200)

  // Primary: server-side proxy for consistent pronunciation.
  try {
    if (cachedAudio) {
      cachedAudio.pause()
      cachedAudio = null
    }
    const res = await fetch(`/api/tts?text=${encodeURIComponent(cleaned)}`, { credentials: 'same-origin' })
    if (!res.ok) throw new Error('tts')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    cachedAudio = audio
    audio.onended = () => {
      URL.revokeObjectURL(url)
      if (cachedAudio === audio) cachedAudio = null
    }
    await audio.play()
  } catch {
    // Fallback: an installed Korean voice, if any.
    if ('speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices()
      const koVoices = voices.filter((v) => v.lang === 'ko-KR' || v.lang.startsWith('ko'))
      const pick = koVoices.find((v) => /sunhi|yuna|google|seoyeon|jihye/i.test(v.name)) ?? koVoices[0]
      if (pick) {
        window.speechSynthesis.cancel()
        const utterance = new SpeechSynthesisUtterance(cleaned)
        utterance.lang = 'ko-KR'
        utterance.voice = pick
        utterance.rate = 0.9
        window.speechSynthesis.speak(utterance)
      }
    }
  }
}

export function cancelSpeech(): void {
  if (typeof window === 'undefined') return
  if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  if (cachedAudio) {
    cachedAudio.pause()
    cachedAudio = null
  }
}