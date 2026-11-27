// The shell's background work (was shell/ShellHooks.tsx, a React island; migration-plan.md, A6):
// the daily WebDAV copy, the screen wake lock, routine links and the tour offer, each through its
// Solid primitive. The tour itself is drawn by App.solid.tsx, lazily.
import { createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { DEMO } from '../lib/demo.ts'
import { wantsWakeLock } from '../lib/wakelock.ts'
import type { Incoming } from '../lib/routine-links.ts'
import { createDailyWebdav } from '../primitives/create-daily-webdav.ts'
import { createWakeLock } from '../primitives/create-wake-lock.ts'
import { createRoutineLinks } from '../primitives/create-routine-links.ts'
import { createTourOffer } from '../primitives/create-tour-offer.ts'

// What a link asks for, each fetched when one comes: a friend's routine opens its preview
// (components/routine-share/routine-links.ts, C7a), a library routine its own flow.
const openIncoming = (item: Incoming) =>
  'payload' in item
    ? import('../components/routine-share/routine-links.ts').then((m) => m.openRoutinePayload(item.payload))
    : import('../components/LibraryLink.solid.ts').then((m) => m.openLibraryLink(item.link))

export interface ShellWork {
  /** Boot has the profile. */
  ready: () => boolean
  /** Signed in or a guest. */
  authed: () => boolean
  /** Fetches the tour's chunk, so its question shows the moment it is asked. */
  loadTour: () => Promise<unknown>
}

export function createShellWork(o: ShellWork): void {
  const S = useStore.select((s) => s.S)
  const synced = useStore.select((s) => !s.user || (s.sync?.status === 'ok' && s.sync.lastSynced > 0))
  // Backup to WebDAV: this device's daily copy, when one is set up (lib/webdav-run.ts).
  createDailyWebdav(() => o.ready() && !DEMO)
  // Bound to the workout, not to the route: checking Stats mid-session keeps the screen on. Not
  // before the shell shows the app (boot has the profile, or someone is signed in).
  // A memo: the lock is taken and let go when the answer changes, not on every profile change.
  createWakeLock(createMemo(() => (o.ready() || o.authed()) && wantsWakeLock(S())))
  const setupDone = createMemo(() => o.authed() && o.ready())
  // A friend's routine link (components/RoutineShare.tsx), once the first setup is through.
  createRoutineLinks(setupDone, openIncoming)
  // "Want a 1-minute tour?" once, in the first idle moment after the screen settles (lib/tour-offer.ts).
  createTourOffer(setupDone, { S, synced, preload: o.loadTour })
}
