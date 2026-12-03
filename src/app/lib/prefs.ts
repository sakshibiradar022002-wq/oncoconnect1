export const ANIMATIONS_KEY = 'sori_animations'

export function animationsEnabled(): boolean {
  if (typeof window === 'undefined') return true
  const stored = localStorage.getItem(ANIMATIONS_KEY)
  if (stored !== null) return stored === '1'
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function setAnimationsEnabled(enabled: boolean): void {
  localStorage.setItem(ANIMATIONS_KEY, enabled ? '1' : '0')
  document.documentElement.classList.toggle('reduce-motion', !enabled)
  window.dispatchEvent(new Event('sori-animations-changed'))
}

export function applyAnimationPreference(): void {
  document.documentElement.classList.toggle('reduce-motion', !animationsEnabled())
}

import { useEffect, useState } from 'react'
export function useAnimationsEnabled(): boolean {
  const [enabled, setEnabled] = useState(animationsEnabled())
  useEffect(() => {
    const handler = () => setEnabled(animationsEnabled())
    window.addEventListener('storage', handler)
    window.addEventListener('sori-animations-changed', handler)
    return () => {
      window.removeEventListener('storage', handler)
      window.removeEventListener('sori-animations-changed', handler)
    }
  }, [])
  return enabled
}