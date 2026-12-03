// A finished unit you tapped open again to look at or fix (Discord: "minimize completed exercises
// so I view only what I have yet to do"). This screen's own memory: a reload folds it back. Keyed
// by index like the units, so a different number of exercises starts over. Shared by React's
// useOpenedUnits and the Solid createOpenedUnits.
import type { ActiveEntry } from '../../lib/domain-types.ts'

/** The units opened by hand, for the number of exercises they were opened with. */
export interface OpenedState {
  len: number
  keys: Set<string>
}

export const unitKey = (u: number[]) => u.join('-')

export const noOpened = (len: number): OpenedState => ({ len, keys: new Set() })

/** The keys still valid for `len` exercises (none once the count changed). */
export const openedKeys = (state: OpenedState, len: number): Set<string> =>
  state.len === len ? state.keys : new Set<string>()

/** Every set of every member ticked, and at least one set each. */
export const unitFinished = (entries: readonly ActiveEntry[], u: number[]) =>
  u.every((idx) => {
    const sets = entries[idx]?.sets ?? []
    return sets.length > 0 && sets.every((s) => s.done)
  })

/** The keys of the units folded away: finished, not current, not opened by hand. */
export function collapsedUnits(
  entries: readonly ActiveEntry[],
  units: number[][],
  cur: number,
  opened: Set<string>,
  collapseOn: boolean,
): Set<string> {
  if (!collapseOn) return new Set()
  return new Set(
    units.filter((u) => !u.includes(cur) && !opened.has(unitKey(u)) && unitFinished(entries, u)).map(unitKey),
  )
}

/** The state after opening or folding `key` again. */
export function withUnitOpen(prev: OpenedState, len: number, key: string, open: boolean): OpenedState {
  const keys = new Set(prev.len === len ? prev.keys : [])
  if (open) keys.add(key)
  else keys.delete(key)
  return { len, keys }
}
