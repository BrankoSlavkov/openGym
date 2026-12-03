// The superset members' elements by entry index, for the refs superset-scroll.ts reads by entry
// (entry-refs.ts). React called each ref again on every render with that render's entry, so the
// maps always held the current entry objects. A Solid element is handed over once, and a tick makes
// a new entry object: `sync` keys the maps by the session's entries again whenever they change. The
// Solid screen runs it right after createEntryRefs prunes and before the superset scroll reads.
import type { ActiveEntry } from '../../lib/domain-types.ts'
import type { EntryRefs } from './entry-refs.ts'

interface Slot {
  el: HTMLElement | null
  rows: Map<number, HTMLElement>
}

export function entrySlots(refs: Pick<EntryRefs, 'exRefs' | 'setRefs'>) {
  const slots = new Map<number, Slot>()
  const slotAt = (idx: number) => {
    let slot = slots.get(idx)
    if (!slot) {
      slot = { el: null, rows: new Map() }
      slots.set(idx, slot)
    }
    return slot
  }
  const put = (entry: ActiveEntry | undefined, slot: Slot) => {
    if (!entry) return
    if (slot.el) refs.exRefs.current.set(entry, slot.el)
    refs.setRefs.current.set(entry, slot.rows)
  }
  return {
    /** A member's block element (null when it goes), with the entry it shows now. */
    bindEx(idx: number, entry: ActiveEntry | undefined, el: HTMLElement | null) {
      const slot = slotAt(idx)
      if (el) {
        slot.el = el
        put(entry, slot)
        return
      }
      slots.delete(idx)
      if (entry) {
        refs.exRefs.current.delete(entry)
        refs.setRefs.current.delete(entry)
      }
    },
    /** A member's set row by its index (null when it goes). */
    bindRow(idx: number, entry: ActiveEntry | undefined, setIdx: number, el: HTMLElement | null) {
      const slot = slotAt(idx)
      if (el) slot.rows.set(setIdx, el)
      else slot.rows.delete(setIdx)
      put(entry, slot)
    },
    /** Keys every member by the entry at its index now. */
    sync(entries: readonly ActiveEntry[]) {
      for (const [idx, slot] of slots) put(entries[idx], slot)
    },
  }
}

export type EntrySlots = ReturnType<typeof entrySlots>
