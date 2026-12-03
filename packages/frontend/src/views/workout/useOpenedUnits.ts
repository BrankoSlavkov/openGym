import { useState } from 'react'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { collapsedUnits, noOpened, openedKeys, unitFinished, withUnitOpen } from './opened-units.ts'

// The rules are in opened-units.ts (shared with createOpenedUnits.solid.ts).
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
  const [openedState, setOpenedState] = useState(() => noOpened(A.entries.length))
  const opened = openedKeys(openedState, A.entries.length)
  const finished = (u: number[]) => unitFinished(A.entries, u)
  const collapsed = collapsedUnits(A.entries, units, cur, opened, collapseOn)
  const setUnitOpen = (key: string, open: boolean) =>
    setOpenedState((prev) => withUnitOpen(prev, A.entries.length, key, open))
  return { opened, finished, collapsed, setUnitOpen }
}
