/** @jsxImportSource @solidjs/web */
// Solid side of useOpenedUnits (opened-units.ts): finished units fold away in the list unless
// tapped open again; the screen's own memory, started over when the number of exercises changes.
import { createMemo, createSignal, untrack } from 'solid-js'
import type { ActiveEntry } from '../../lib/domain-types.ts'
import { collapsedUnits, noOpened, openedKeys, unitFinished, withUnitOpen, type OpenedState } from './opened-units.ts'

export function createOpenedUnits(input: {
  entries: () => readonly ActiveEntry[]
  units: () => number[][]
  cur: () => number
  collapseOn: () => boolean
}) {
  const [state, setState] = createSignal<OpenedState>(noOpened(untrack(input.entries).length))
  const opened = createMemo(() => openedKeys(state(), input.entries().length))
  const finished = (u: number[]) => unitFinished(input.entries(), u)
  const collapsed = createMemo(() =>
    collapsedUnits(input.entries(), input.units(), input.cur(), opened(), input.collapseOn()),
  )
  const setUnitOpen = (key: string, open: boolean) => {
    const len = untrack(input.entries).length
    setState((prev) => withUnitOpen(prev, len, key, open))
  }
  return { opened, finished, collapsed, setUnitOpen }
}
