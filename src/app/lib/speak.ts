// Shared Korean text-to-speech helper. Prefers an installed Korean voice via the
// Web Speech API and falls back to the server-side /api/tts proxy (Google Translate
// TTS) when none is available. Safe to call from any component.
let cachedAudio: HTMLAudioElement | null = null

export async function speak(text: string): Promise<void> {
  if (typeof window === 'undefined' || !text.trim()) return
  const cleaned = text.trim().slice(0, 200)

  // Prefer a known high-quality Korean voice when one is installed. Many OS
  // voices (e.g. Windows' older "Heami") mispronounce common syllables, so we
  // only trust voices whose name suggests a modern engine; otherwise fall back
  // to the server-side Google TTS proxy for consistent pronunciation.
  if ('speechSynthesis' in window) {
    const voices = window.speechSynthesis.getVoices()
    const koVoices = voices.filter((v) => v.lang === 'ko-KR' || v.lang.startsWith('ko'))
    const trusted = ['sunhi', 'yuna', 'google', 'seoyeon', 'jihye', 'heami', 'microsoft']
    const pick = koVoices.find((v) => trusted.some((t) => v.name.toLowerCase().includes(t)))
      ?? koVoices[0]
    // Only use the native voice if it looks like a modern engine; otherwise proxy.
    const name = (pick?.name ?? '').toLowerCase()
    const useNative = pick && (name.includes('sunhi') || name.includes('yuna') || name.includes('google') || name.includes('seoyeon') || name.includes('jihye'))
    if (useNative) {
      window.speechSynthesis.cancel()
      const utterance = new SpeechSynthesisUtterance(cleaned)
      utterance.lang = 'ko-KR'
      utterance.voice = pick
      utterance.rate = 0.9
      window.speechSynthesis.speak(utterance)
      return
    }
  }

  // Fallback: server-side proxy.
  try {
    if (cachedAudio) {
      cachedAudio.pause()
      cachedAudio = null
    }
    const res = await fetch(`/api/tts?text=${encodeURIComponent(cleaned)}`, { credentials: 'same-origin' })
    if (!res.ok) return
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
    /* TTS unavailable */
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