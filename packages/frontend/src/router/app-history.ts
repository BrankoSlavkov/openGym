// The app's history adapter: @solidjs/router's hash history (#/home), plus the entry numbers the
// app reads (migration-plan.md, S4).
//
// lib/nav.ts asks "is there a page to go back to?" and "what did the entry before show?" by an
// entry's number, and Modals.tsx numbers a sheet's own entry one past the page's. Those numbers
// were TanStack Router's `__TSR_index` (and react-router's `idx` before it); the names stay, so a
// tab left open across the update, and the code that reads them, keep working. Each entry also
// gets a `key` (react-router's name) that a view keyed on its entry reads.
import { hashHistory, type RouterHistory } from '@solidjs/router'

const newKey = () => Math.random().toString(36).slice(2, 10)

type EntryState = Record<string, unknown> & {
  __TSR_index?: number
  __TSR_key?: string
  key?: string
  openGymSheet?: boolean
}

const stateNow = (win: Window): EntryState | null => {
  try {
    const st: unknown = win.history.state
    return st && typeof st === 'object' ? (st as EntryState) : null
  } catch {
    return null
  }
}

/**
 * Gives the current entry a number and a key when it has none: the first page of the session is 0.
 * An entry written by react-router before (`{ usr, key, idx }`) keeps its number.
 */
export function adoptEntry(win: Window = window) {
  try {
    const st = stateNow(win)
    if (st && typeof st.__TSR_index === 'number' && typeof st.__TSR_key === 'string') return
    const idx = typeof st?.__TSR_index === 'number' ? st.__TSR_index : typeof st?.idx === 'number' ? st.idx : 0
    const key = typeof st?.key === 'string' ? st.key : newKey()
    win.history.replaceState({ ...st, __TSR_index: idx, key, __TSR_key: key }, '')
  } catch {
    /* a sandboxed frame: start numbering afresh */
  }
}

/** The number of the current entry (0 for the first of the session). */
export const entryIndex = (win: Window = window) => Number(stateNow(win)?.__TSR_index) || 0

/** The app's history: hash history whose every write carries the entry's number and key. */
export function appHashHistory(win: Window = window): RouterHistory {
  adoptEntry(win)
  const base = hashHistory()
  return {
    ...base,
    // The entry's own state (number, key, and what navigate(to, { state }) passed) on every read,
    // back and forward included: the hash alone would lose it.
    get: () => ({ value: win.location.hash.slice(1), state: stateNow(win) ?? undefined }),
    init(notify) {
      const onPageEntry = () => {
        if (!stateNow(win)?.openGymSheet) notify()
      }
      const stopHash = base.init?.(onPageEntry)
      // Back and Forward can change the entry without changing the hash.
      win.addEventListener('popstate', onPageEntry)
      return () => {
        stopHash?.()
        win.removeEventListener('popstate', onPageEntry)
      }
    },
    set(change) {
      const index = change.replace ? entryIndex(win) : entryIndex(win) + 1
      const key = newKey()
      const state = change.state && typeof change.state === 'object' ? (change.state as EntryState) : {}
      base.set({ ...change, state: { ...state, __TSR_index: index, key, __TSR_key: key } })
    },
  }
}
