// Where each page was scrolled to, and the edge swipe's preview (migration-plan.md, S4; the logic
// of App.tsx before it, unchanged).
//
// Forward navigation starts at the top; going back lands where you left off. The position is
// recorded from scroll events rather than read at route change, because by then a shorter page may
// already have clamped it. The edge swipe back (lib/edge-swipe-back.ts) asks for the page it goes
// back to underneath while the finger moves (`preview`), and says where it is going as it lets go
// (`returning`): that page comes back where it was scrolled to.
import { createEffect, createMemo, createSignal, onSettled, untrack, type Accessor } from 'solid-js'
import { BACK_PREVIEW_EVENT } from '../lib/edge-swipe-back.ts'
import { notePath } from '../lib/nav.ts'
import type { LocationSnapshot } from '../router/location-store.ts'

export function createScrollMemory(snap: Accessor<LocationSnapshot>) {
  const positions = new Map<string, number>()
  // The path the page was last drawn at: the previous one while a new page renders.
  let lastPath: string | null = null
  let returning: string | null = null
  const [preview, setPreview] = createSignal<string | null>(null)

  onSettled(() => {
    const onScroll = () => {
      // Modals pins the body while a sheet is open; scrollY is 0 then, not a position.
      if (document.body.style.position === 'fixed') return
      if (lastPath !== null) positions.set(lastPath, window.scrollY)
    }
    const onPreview = (e: Event) => {
      const detail: unknown = e instanceof CustomEvent ? e.detail : null
      if (!detail || typeof detail !== 'object') return
      if ('commit' in detail) returning = typeof detail.commit === 'string' ? detail.commit : null
      else setPreview('path' in detail && typeof detail.path === 'string' ? detail.path || null : null)
    }
    // A tap on the page's own back button lands the same way as the swipe (which presses it).
    // Capture phase, so this is known before the button's own handler navigates.
    const onClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return
      const to = e.target.closest('#app > .page:not(.under) [data-back]')?.getAttribute('data-back')
      if (to) returning = to
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener(BACK_PREVIEW_EVENT, onPreview)
    document.addEventListener('click', onClick, true)
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener(BACK_PREVIEW_EVENT, onPreview)
      document.removeEventListener('click', onClick, true)
    }
  })

  // Effects re-run whenever their compute gives a new value, and an object is new every time: the
  // memo makes this run once per (path, how we got there), as App.tsx's layout effect did.
  const nav = createMemo(() => snap().location.pathname + '\n' + snap().navType)
  createEffect(
    () => nav(),
    () => {
      const { location, navType } = untrack(snap)
      const { pathname, key } = location
      // Any navigation ends a preview: promoted (it is the page now) or not needed any more.
      setPreview(null)
      const first = lastPath === null
      const samePath = lastPath === pathname
      lastPath = pathname
      notePath(pathname, key)
      if (returning && returning === pathname && !first) {
        returning = null
        const y = positions.get(pathname) || 0
        // Promoted from the preview it is laid out already: back at y in this same frame. A page
        // mounted fresh needs its layout pass first, as a POP does.
        if (document.querySelector('#app > .page[data-promoted]')) {
          window.scrollTo(0, y)
          return
        }
        const frame = window.requestAnimationFrame(() => window.scrollTo(0, y))
        return () => window.cancelAnimationFrame(frame)
      }
      returning = null
      // A fresh load arrives as a POP with nothing remembered: to the top, now (not a frame later,
      // which would land on top of a scroll a view made on mount), and remembered as the top.
      if (navType !== 'POP' || first) {
        window.scrollTo(0, 0)
        positions.set(pathname, 0)
        return
      }
      // A POP that stays on the route is a sheet's own history entry unwinding (Modals.tsx): the
      // page is where it was, and a view that scrolled on purpose must not be dragged back.
      if (samePath) return
      const y = positions.get(pathname) || 0
      // The restored view needs a layout pass before it is tall enough to scroll to y.
      const frame = window.requestAnimationFrame(() => window.scrollTo(0, y))
      return () => window.cancelAnimationFrame(frame)
    },
  )

  return {
    preview,
    /** Where `path` was left, for the page drawn underneath during a swipe. */
    scrollOf: (path: string) => positions.get(path) || 0,
    /** The path drawn before the current navigation (for the arrival motion). */
    lastPath: () => lastPath,
  }
}
