// A session's running time as "12:34" since `start` (Elapsed.tsx and Elapsed.solid.tsx).
// `pausedAt` (#976, lib/workout-pause.js): a paused workout's clock stands at its pause.
export function elapsedText(start: number, pausedAt = 0, now = Date.now()) {
  const s = Math.max(0, Math.floor(((pausedAt > 0 ? pausedAt : now) - start) / 1000))
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0')
}
