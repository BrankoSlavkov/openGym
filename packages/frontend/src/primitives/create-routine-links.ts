// Routine links for the whole app, the Solid side of RoutineShare's old useRoutineLinks: the link
// the web app opened with, a later #/r/... in the address bar, https://opengym.ch/r#..., and a whole
// library routine, https://opengym.ch/routines/<slug>/ (lib/routine-links.ts reads them). One that
// arrives before the app is set up (`ready()`) waits until it is.
import { createEffect, onSettled } from 'solid-js'
import { takeBootLink, watchRoutineLinks, type Incoming } from '../lib/routine-links.ts'

/** `open` shows what a link asks for (the routine's preview, the library routine). */
export function createRoutineLinks(ready: () => boolean, open: (item: Incoming) => unknown): void {
  let pending: Incoming | null = takeBootLink()
  let isReady = false
  onSettled(() =>
    watchRoutineLinks((item) => {
      if (isReady) void open(item)
      else pending = item
    }),
  )
  createEffect(ready, (on) => {
    isReady = on
    if (!on || !pending) return
    const item = pending
    pending = null
    setTimeout(() => open(item), 0)
  })
}
