// The superset members' elements by entry index, for the refs superset-scroll.ts reads by entry
// (entry-refs.ts). React called each ref again on every render with that render's entry, so the
// maps always held the current entry objects. A Solid element is handed over once, and a tick makes
// a new entry object: `sync` keys the maps by the session's entries again whenever they change. The
// Solid screen runs it right after createEntryRefs prunes and before the superset scroll reads.
// Each drawn member has a slot of its own: a layout switch draws the new members before the old
// ones go, so the newest slot at an index wins and an old one going lets go only of itself.
import type { ActiveEntry } from '../../lib/domain-types.ts'
import type { EntryRefs } from './entry-refs.ts'

interface Slot {
  el: HTMLElement | null
  rows: Map<number, HTMLElement>
}

export function entrySlots(refs: Pick<EntryRefs, 'exRefs' | 'setRefs'>) {
  const slots = new Map<number, Slot>()
  const put = (entry: ActiveEntry | undefined, slot: Slot) => {
    if (!entry) return
    if (slot.el) refs.exRefs.current.set(entry, slot.el)
    else refs.exRefs.current.delete(entry)
    refs.setRefs.current.set(entry, slot.rows)
  }
  return {
    /** A drawn member at `idx`; `entry` reads the entry at that index now. */
    member(idx: number, entry: () => ActiveEntry | undefined) {
      const slot: Slot = { el: null, rows: new Map() }
      slots.set(idx, slot)
      const mine = () => slots.get(idx) === slot
      return {
        bindEx(el: HTMLElement) {
          slot.el = el
          if (mine()) put(entry(), slot)
        },
        bindRow(setIdx: number, el: HTMLElement | null) {
          if (el) slot.rows.set(setIdx, el)
          else slot.rows.delete(setIdx)
          if (mine()) put(entry(), slot)
        },
        release() {
          if (!mine()) return
          slots.delete(idx)
          const e = entry()
          if (e) {
            refs.exRefs.current.delete(e)
            refs.setRefs.current.delete(e)
          }
        },
      }
    },
    /** Keys every member by the entry at its index now. */
    sync(entries: readonly ActiveEntry[]) {
      for (const [idx, slot] of slots) put(entries[idx], slot)
    },
  }
}

export type EntrySlots = ReturnType<typeof entrySlots>
