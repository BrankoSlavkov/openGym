/** @jsxImportSource @solidjs/web */
// Which lift a Tools card works from, and its 1RM: from the log until you type your own (was
// useLift in Tools.tsx; migration-plan.md, C5). Each card has its own.
import { createMemo, createSignal, untrack, type Accessor } from 'solid-js'
import { best1RM, formulaOf } from '../../lib/onerm.ts'
import { dropGrid } from '../../lib/plates.ts'
import { currentDbLoad } from '../../lib/dumbbells.ts'
import { exercisePicker } from '../../components/sheets/solid-sheets-lazy.ts'
import type { AppState } from '../../lib/domain-types.ts'
import type { LiftOption } from './tools-model.ts'

export type Lift = ReturnType<typeof createLift>

/** `log`: the state as the 1RMs read it, changed only with the log (tools-model sameLog). */
export function createLift(S: Accessor<AppState>, log: Accessor<AppState>, lifts: Accessor<LiftOption[]>) {
  // The most logged lift when the card opens; a later log does not move the choice.
  const [id, setId] = createSignal<string | null>(untrack(() => lifts()[0]?.id || null))
  const [typed, setTyped] = createSignal<number | null>(null)
  const best = createMemo(() => {
    const ex = id()
    const s = log()
    return ex ? best1RM(s, ex, formulaOf(s), currentDbLoad(s, ex)) : null
  })
  const oneRm = createMemo(() => typed() ?? (best()?.est || 100))
  const grid = createMemo(() => {
    const ex = id()
    return dropGrid(S(), ex ? { id: ex } : {})
  })
  const pick = (next: string) => {
    setId(next)
    setTyped(null)
  }
  const other = () => {
    const p = exercisePicker(
      (ex: { id: string }) => {
        pick(ex.id)
        p.close()
      },
      { title: 'Pick a lift' },
    )
  }
  return { id, best, oneRm, setOneRm: (v: number) => setTyped(v), pick, other, grid, typed: () => typed() != null }
}
