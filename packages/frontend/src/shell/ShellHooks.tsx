// The shell's work that still runs on React hooks (migration-plan.md, S4), in one island that draws
// nothing but the tour: the daily WebDAV copy, the screen wake lock, routine links, the tour offer
// and the tour itself. Each moves into the Solid shell as its Solid primitive lands (S7), and this
// file goes in F1.
import { Suspense, lazy } from 'react'
import { DEMO } from '../lib/demo.ts'
import { useDailyWebdav } from '../lib/use-daily-webdav.ts'
import { useWakeLock } from '../lib/wakelock.ts'
import { useTour } from '../lib/tour.ts'
import { useTourOffer } from '../lib/tour-offer.ts'
import { useRoutineLinks } from '../lib/use-routine-links.ts'

// The app tour's overlay (components/Tour.tsx): fetched when it opens, never before.
const loadTour = () => import('../components/Tour.tsx')
const Tour = lazy(loadTour)

export interface ShellHooksProps {
  /** Boot has the profile. */
  ready: boolean
  /** Signed in or a guest. */
  authed: boolean
  /** The running workout wants the screen kept on. */
  wakeLock: boolean
}

export function ShellHooks(props: ShellHooksProps) {
  // Backup to WebDAV: this device's daily copy, when one is set up (lib/webdav-run.ts).
  useDailyWebdav(props.ready && !DEMO)
  // Bound to the workout, not to the route: checking Stats mid-session keeps the screen on.
  useWakeLock(props.wakeLock)
  const setupDone = props.authed && props.ready
  // A friend's routine link (components/routine-share/routine-links.ts), once the first setup is through.
  useRoutineLinks(setupDone)
  // "Want a 1-minute tour?" once, in the first idle moment after the screen settles (lib/tour-offer.ts).
  useTourOffer(setupDone, loadTour)
  const tour = useTour()
  return tour && props.authed ? (
    <Suspense fallback={null}>
      <Tour />
    </Suspense>
  ) : null
}
