// The ways into Your year (components/Wrapped.jsx), kept small because they sit in the main bundle:
// Home's card in December and January, the row in Stats for any year with workouts (Stats.tsx, its
// list of pages), the December web push (api/wrapped.ts), and #/stats?wrapped=2026. The stories themselves load on first open.
import { Suspense, lazy, useEffect } from 'react'
import { useLocation, useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { useWrappedUI, openWrapped, openMonthStory } from '../lib/wrapped-ui.ts'
import { homeCardYear, wrappedNow, withYear } from '../lib/wrapped.ts'
import { Button } from './ui.tsx'
import Icon from './Icon.tsx'
import CardHead from './CardHead.tsx'
import { EmojiText } from './Glyph.tsx'
import type { AppState } from '../lib/domain-types.ts'

const Wrapped = lazy(() => import('./Wrapped.tsx'))

/** Home, from Dec 1 to Jan 31: "Your 2026 in openGym is ready", until it is opened or put away. */
export function WrappedHomeCard({ S }: { S: AppState }) {
  const update = useStore((s) => s.update)
  const year = homeCardYear(S, wrappedNow())
  if (!year) return null
  return (
    <div className="card wr-home" data-wrapped-home>
      <CardHead
        icon="sparkles"
        eyebrow="Your year in openGym"
        title={<EmojiText text={`Your ${String(year)} in openGym is ready 🎉`} />}
        sub="Workouts, records and one very honest personality test. Tap to see your year."
        action={
          <button
            type="button"
            className="iconbtn wr-x"
            aria-label="Not now"
            onClick={() =>
              update((s) => {
                s.wrapped = withYear(s, 'dismissed', year)
              })
            }
          >
            <Icon name="xmark" />
          </button>
        }
      />
      <Button variant="primary" icon="sparkles" onClick={() => openWrapped(year)}>
        Show me my year
      </Button>
    </div>
  )
}

/**
 * Lives in App: shows the stories when a year is open, and opens them from a #/…?wrapped=2026 link
 * (the December push opens one).
 */
export function WrappedLayer({ ready }: { ready: boolean }) {
  const year = useWrappedUI((s) => s.year)
  const month = useWrappedUI((s) => s.month)
  const loc = useLocation()
  const nav = useNavigate()
  useEffect(() => {
    if (!ready) return
    const m = /[?&]wrapped=(\d{4})\b/.exec(loc.search || '')
    // Your month (v1.4.5): #/stats?month=2026-10.
    const mm = /[?&]month=(\d{4}-\d{2})\b/.exec(loc.search || '')
    if (!m && !mm) return
    if (m) openWrapped(Number(m[1]))
    else if (mm) openMonthStory(mm[1])
    nav(loc.pathname, { replace: true })
  }, [ready, loc.search]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!year && !month) return null
  return (
    <Suspense fallback={null}>
      <Wrapped />
    </Suspense>
  )
}
