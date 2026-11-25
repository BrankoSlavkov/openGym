import { useEffect } from 'react'
import type { RefObject } from 'react'
import { afterScrollRestore } from '../../components/modals/scroll-restore.ts'
import { unitScroller } from './scroll-to-unit.ts'

// After the finished exercise folded away (toggle, above): the new current one is the next thing
// to do, so if it now sits under the header or low on the screen with little more than its title
// showing, it glides up under the header. Where it is already in reach the page stays put. Run
// after a closing sheet has put the page back (the effort picker ticks the set as it closes).
export function useRevealCur({
  revealCur,
  cur,
  listMode,
  listRef,
  hdrRef,
  scrollToUnit,
}: {
  revealCur: RefObject<boolean>
  cur: number
  listMode: boolean
  listRef: RefObject<HTMLDivElement | null>
  hdrRef: RefObject<HTMLDivElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}) {
  useEffect(() => {
    if (!revealCur.current) return
    revealCur.current = false
    if (!listMode) return
    return afterScrollRestore(() => {
      const el = listRef.current?.querySelector('.wl-unit.cur')
      if (!el || typeof el.getBoundingClientRect !== 'function') return
      const top = el.getBoundingClientRect().top
      const under = hdrRef.current?.getBoundingClientRect?.().bottom || 0
      const screen = window.innerHeight || 0
      if (!screen || (top >= under && top <= screen * 0.55)) return
      scrollToUnit(el, true)
    })
  }, [cur])
}
