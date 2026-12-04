/** @jsxImportSource @solidjs/web */
// Flips the app's real light/dark theme on and off twice (~2.4s) instead of laying an
// opaque black/white rectangle over the screen: the alert reads as the app itself
// blinking, and it always settles back on whatever theme the user actually had.
import { createEffect } from 'solid-js'
import { useUI } from '../store/useUI.ts'

export default function TimerFlash() {
  const id = useUI.select((s) => s.timerFlashId)
  createEffect(id, (flash) => {
    if (!flash) return
    const de = document.documentElement
    const original = de.dataset.theme
    const opposite = original === 'light' ? 'dark' : 'light'
    const steps = [opposite, original, opposite, original]
    const timers = steps.map((theme, i) =>
      setTimeout(() => {
        de.dataset.theme = theme
      }, i * 600),
    )
    return () => {
      timers.forEach(clearTimeout)
      de.dataset.theme = original
    }
  })
  return null
}
