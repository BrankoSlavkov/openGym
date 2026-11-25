// Screen Wake Lock, the Solid side of useWakeLock (lib/wakelock.ts): keeps the display on while a
// workout is running, so nobody has to unlock their phone between sets. lib/wakelock.ts keeps the
// intent and re-acquires the lock on every visibilitychange, since the browser drops it whenever
// the document stops being visible.
import { createEffect } from 'solid-js'
import { releaseWakeLock, requestWakeLock } from '../lib/wakelock.ts'

/** Holds the lock for as long as `enabled()` stays true (wantsWakeLock decides it for a profile). */
export function createWakeLock(enabled: () => boolean): void {
  createEffect(enabled, (on) => {
    if (!on) return
    requestWakeLock()
    return releaseWakeLock
  })
}
