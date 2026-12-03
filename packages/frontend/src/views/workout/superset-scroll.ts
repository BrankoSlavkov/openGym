// Supersets: after a tick moves the marker from one member to the next, the next member's row (Cards)
// or block (the list) comes into view. Shared by React's useSupersetScroll and the Solid
// createSupersetScroll; the screen calls this whenever the marker, the superset, the layout or the
// number of exercises changes.
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { afterScrollRestore, scrollRestorePending } from '../../components/modals/scroll-restore.ts'
import type { Box } from './box.ts'
import type { ExRefs, SetRefs } from './entry-refs.ts'
import { rowOnScreen } from './screen-geometry.ts'

export interface SupersetScrollInput {
  // The marker's index when this last ran (moveUnitAt in workout-edits.ts writes it too). It also runs on mount, when two
  // exercises are paired, on List → Cards and when a unit is moved up or down. Each of those used
  // to ask for the same scroll, and a sheet closing in the same tap (the weigh-in sheet a session
  // starts through, the exercise ⋯ menu, the Layout menu) undid it on the spot. Once the scroll
  // waits for that restore they would land, and a session started through the weigh-in sheet
  // would open with its header off screen. So a run the marker did not cause scrolls only a row
  // that is off screen, and never while a sheet is still putting the page back. Coming back to
  // the session with the row below the fold still brings it back, as it always did.
  lastCur: Box<number | null>
  cur: number
  unit: number[]
  isSuperset: boolean
  listMode: boolean
  /**
   * What the screen shows when the scroll runs, which may be after this call: the store clones the
   * whole state on every write and the ref maps are keyed by entry object, so an entry kept from an
   * earlier render can be a key nothing is under any more.
   */
  shown: () => { entries: readonly ActiveEntry[]; cur: number }
  exRefs: ExRefs
  setRefs: SetRefs
  hdrRef: Box<HTMLElement | null>
  listRef: Box<HTMLElement | null>
}

/** Records the marker and asks for the scroll when it is due; returns what cancels one not yet run. */
export function supersetScroll({
  lastCur,
  cur,
  unit,
  isSuperset,
  listMode,
  shown,
  exRefs,
  setRefs,
  hdrRef,
  listRef,
}: SupersetScrollInput): (() => void) | undefined {
  // Judged by index alone. A unit moved up or down carries the marker's index with it, and
  // moveUnitAt records the new index here itself before this runs, so that reads as no move;
  // a superset of two rows of the same exercise still reads the tick from one to the other as
  // a move.
  const was = lastCur.current
  lastCur.current = cur
  const moved = was != null && was !== cur
  if (!isSuperset) return
  // A superset is one card in every layout, so moving the marker from one member to the next
  // does not change which `.wl-unit` is current: the list's own scroll (to `.wl-unit.cur`)
  // stands still, and the partner's row stays below the fold. The member rows carry their refs
  // in the list too, so the next member's row is brought into view here the same way the cards
  // view does it — but only when the marker moved WITHIN this superset (member → member). A
  // move that leaves the unit (the next unit after a round, revealCur) is the list's own job,
  // and mount/pairing/layout switches are not moves at all, where the list leaves "current" put.
  if (listMode && (!moved || was == null || !unit.includes(was))) return
  // A run the marker did not cause, with a sheet closing in the same tap, never scrolled: the
  // restore undid it. Keep that by not asking at all. Asking after the restore and then judging
  // the row would centre a first row that a tall first block (a note, "Last time", the
  // progression line) pushes partly under the tab bar, and scroll the header away.
  if (!moved && scrollRestorePending()) return
  // Rating the set (RIR or RPE, one picker) closes the sheet and ticks the set in one tap, and
  // the sheet's un-pin puts the page back where it stood, now and once more a frame later
  // (components/Modals.jsx). A scroll asked for in this same commit was undone a few ms later,
  // every time, and the partner's row stayed below the fold. With no sheet closing in the last
  // third of a second, afterScrollRestore runs this at once, as the tick always did.
  return afterScrollRestore(() => {
    const { entries, cur: at } = shown()
    const entry = entries[at]
    // Cards centres the actionable set row so a tall first block does not push it off; the list
    // has the whole session stacked under a pinned header, so it brings the next member's
    // exercise block (its name first) up under the header, not the set field — you want to see
    // which exercise you are on, then the row. Fall back to the row/block the other way round.
    const firstIncomplete = entry?.sets?.findIndex((s) => !s.done) ?? -1
    const setIdx = firstIncomplete >= 0 ? firstIncomplete : (entry?.sets?.length ?? 0) - 1
    const row = setIdx >= 0 && entry ? setRefs.current.get(entry)?.get(setIdx) : undefined
    const block = entry && exRefs.current.get(entry)
    const el = listMode ? block || row : row || block
    if (!el || typeof el.scrollIntoView !== 'function') return
    if (!moved && rowOnScreen(el)) return
    // In the list the header is pinned over the page: land the block below it (block:'start',
    // fed the header's current height like scrollToUnit) rather than behind it. Cards has no
    // pinned header, so the actionable row is centred as it was.
    if (listMode) {
      const hdrH = hdrRef.current?.offsetHeight
      if (hdrH) listRef.current?.style.setProperty('--whdr-h', hdrH + 'px')
      const still =
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView(still ? { block: 'start' } : { block: 'start', behavior: 'smooth' })
    } else {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  })
}
