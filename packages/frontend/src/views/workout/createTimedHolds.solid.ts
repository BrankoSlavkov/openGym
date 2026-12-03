/** @jsxImportSource @solidjs/web */
// Solid side of useTimedHolds (timed-holds.ts): starts holds and hands them back to their rows;
// binds the chain's hooks and a hold restored after a reload as the screen mounts (bindAuto first,
// then bindWork, as the React screen does), and takes the chain's hooks back as it goes.
import { onSettled, untrack } from 'solid-js'
import type { ActiveSession } from '../../lib/domain-types.ts'
import { timedHolds, type StartTimed, type TimedHoldsCtx } from './timed-holds.ts'
import type { ProfileState } from './store-types.ts'

export type TimedHoldsInput = Omit<TimedHoldsCtx, 'A' | 'S' | 'editing'> & {
  A: () => ActiveSession
  S: () => ProfileState
  editing: () => boolean
}

export function createTimedHolds(input: TimedHoldsInput): StartTimed {
  const holds = timedHolds(() =>
    untrack(() => ({
      A: input.A(),
      S: input.S(),
      editing: input.editing(),
      update: input.update,
      mutEntry: input.mutEntry,
      toggle: input.toggle,
    })),
  )
  onSettled(() => {
    const unbind = holds.bindAuto()
    holds.bindWork()
    return unbind
  })
  return holds.startTimed
}
