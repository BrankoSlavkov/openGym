/** @jsxImportSource @solidjs/web */
// Lives in the shell (migration-plan.md, A6; was WrappedLayer in WrappedEntry.tsx): shows the year or
// month stories when one is open, and opens them from a #/…?wrapped=2026 or #/stats?month=2026-10
// link (the December push opens one). Small, since it is in the first load; the stories
// (Wrapped.solid.tsx) load on first open.
import { createEffect, createMemo, lazy, Show } from 'solid-js'
import { useWrappedUI, openWrapped, openMonthStory } from '../lib/wrapped-ui.ts'
import { nav } from '../lib/nav.ts'
import { useAppLocation } from '../router/solid-location.solid.ts'

const Wrapped = lazy(() => import('./Wrapped.solid.tsx'))

export default function WrappedLayer(props: { ready: boolean }) {
  const open = useWrappedUI.select((s) => !!(s.year || s.month))
  const loc = useAppLocation()
  // The address's query once the app is set up (a memo, so a new path alone does not count).
  const search = createMemo(() => (props.ready ? loc().search || '' : null))
  createEffect(search, (q) => {
    if (q == null) return
    const m = /[?&]wrapped=(\d{4})\b/.exec(q)
    // Your month (v1.4.5): #/stats?month=2026-10.
    const mm = /[?&]month=(\d{4}-\d{2})\b/.exec(q)
    if (!m && !mm) return
    if (m) openWrapped(Number(m[1]))
    else if (mm) openMonthStory(mm[1])
    nav(loc().pathname, { replace: true })
  })
  return (
    <Show when={open()}>
      <Wrapped />
    </Show>
  )
}
