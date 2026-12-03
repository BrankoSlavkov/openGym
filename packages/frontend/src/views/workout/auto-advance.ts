// Cards and Focus: when the rest after a timed exercise's last set runs out, the next exercise
// comes up on its own (#532, lib/supersetFlow.ts advanceAfterTimedRest), and after any exercise
// with Settings → Workout → "Next exercise when the rest ends" on (#1017). The screen calls this
// once per rest (whenever the ready rest's end changes); React's useAutoAdvance and the Solid
// createAutoAdvance share it.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { supersetUnits, modeOf } from '../../lib/history.ts'
import { advanceAfterTimedRest } from '../../lib/supersetFlow.ts'
import type { Update } from './store-types.ts'

export interface AutoAdvanceInput {
  readyRestEnds: number | undefined
  listMode: boolean
  editing: boolean
  update: Update
}

/** Moves the marker to the next exercise when the ready rest asks for it; does nothing otherwise. */
export function autoAdvance({ readyRestEnds, listMode, editing, update }: AutoAdvanceInput): void {
  const readyRest = useUI.getState().timer
  if (readyRestEnds === undefined || !readyRest?.ready || listMode || editing) return
  const live = useStore.getState().S.active
  if (!live) return
  // #1017: with "Next exercise when the rest ends" on, weighted work moves on too.
  const every = useStore.getState().S.autoNextExercise === true
  const timed = (idx: number) =>
    every || modeOf({ ...(live.entries[idx]?.target || {}), id: live.entries[idx]?.id }) === 'time'
  const to = advanceAfterTimedRest(
    live.entries,
    supersetUnits(live.entries),
    readyRest.forIdx ?? -1,
    live.cur ?? 0,
    timed,
  )
  if (to != null)
    update((s) => {
      if (s.active && s.active.cur === live.cur) s.active.cur = to
    })
}
