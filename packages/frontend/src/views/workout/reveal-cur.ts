// After the finished exercise folded away (set-toggle.ts sets the flag): the new current one is the
// next thing to do, so if it now sits under the header or low on the screen with little more than
// its title showing, it glides up under the header. Where it is already in reach the page stays
// put. Run after a closing sheet has put the page back (the effort picker ticks the set as it
// closes). The screen calls this whenever the marker moves; React's useRevealCur and the Solid
// createRevealCur share it.
import { afterScrollRestore } from '../../components/modals/scroll-restore.ts'
import type { Box } from './box.ts'
import type { unitScroller } from './scroll-to-unit.ts'

export interface RevealCurInput {
  /** Set by the tick that finished a unit; taken (cleared) here. */
  revealCur: Box<boolean>
  listMode: boolean
  listRef: Box<HTMLElement | null>
  hdrRef: Box<HTMLElement | null>
  scrollToUnit: ReturnType<typeof unitScroller>
}

/** Takes the flag and, in the list, asks for the reveal; returns what cancels a reveal not yet run. */
export function revealCurAfterMove({
  revealCur,
  listMode,
  listRef,
  hdrRef,
  scrollToUnit,
}: RevealCurInput): (() => void) | undefined {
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
}
