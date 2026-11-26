/** @jsxImportSource @solidjs/web */
// A session's running time, "12:34" since `start` (the Solid side of Elapsed.tsx): only this text
// changes every second. `pausedAt` (#976): a paused workout's clock stands at its pause.
import { createEffect, createSignal, untrack } from 'solid-js'
import { elapsedText } from './elapsed-core.ts'

export default function Elapsed(props: { start: number; pausedAt?: number }) {
  const [t, setT] = createSignal(
    untrack(() => elapsedText(props.start, props.pausedAt ?? 0)),
    { ownedWrite: true },
  )
  createEffect(
    () => props.start + ':' + (props.pausedAt ?? 0),
    () => {
      const start = untrack(() => props.start)
      const pausedAt = untrack(() => props.pausedAt ?? 0)
      const tick = () => setT(elapsedText(start, pausedAt))
      tick()
      if (pausedAt > 0) return
      // Hidden (another app, the screen locked), nobody reads it: no update a second, and the
      // count is right again the moment the page shows.
      const onTick = () => {
        if (!document.hidden) tick()
      }
      const iv = setInterval(onTick, 1000)
      document.addEventListener('visibilitychange', onTick)
      return () => {
        clearInterval(iv)
        document.removeEventListener('visibilitychange', onTick)
      }
    },
  )
  return <span>{t()}</span>
}
