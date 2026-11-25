import { useState } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'

export function useOpenedUnits({
  A,
  units,
  cur,
  collapseOn,
}: {
  A: ActiveSession
  units: number[][]
  cur: number
  collapseOn: boolean
}) {
  // A finished unit you tapped open again to look at or fix (Discord: "minimize completed exercises
  // so I view only what I have yet to do"). This screen's own memory: a reload folds it back.
  // Keyed by index like the units, so a different number of exercises starts over.
  const [openedState, setOpenedState] = useState(() => ({ len: A.entries.length, keys: new Set<string>() }))
  const opened = openedState.len === A.entries.length ? openedState.keys : new Set<string>()
  const finished = (u: number[]) =>
    u.every((idx) => {
      const sets = A.entries[idx]?.sets ?? []
      return sets.length > 0 && sets.every((s) => s.done)
    })
  const collapsed = new Set(
    collapseOn
      ? units.filter((u) => !u.includes(cur) && !opened.has(u.join('-')) && finished(u)).map((u) => u.join('-'))
      : [],
  )
  const setUnitOpen = (key: string, open: boolean) =>
    setOpenedState((prev) => {
      const keys = new Set(prev.len === A.entries.length ? prev.keys : [])
      if (open) keys.add(key)
      else keys.delete(key)
      return { len: A.entries.length, keys }
    })
  return { opened, finished, collapsed, setUnitOpen }
}
