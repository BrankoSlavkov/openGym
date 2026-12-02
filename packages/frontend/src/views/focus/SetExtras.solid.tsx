/** @jsxImportSource @solidjs/web */
// The drops and bursts of the set on screen, or of one of its sides, in the Solid Focus view. Rows
// are kept by position, so a field keeps its focus while it is typed in.
import { createMemo, For } from 'solid-js'
import { sx } from '../../solid/sx.ts'
import type { SetRow } from '../../lib/domain-types.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Focus } from './create-focus.solid.ts'
import { burstRows, dropRows } from './focus-sets.ts'
import LoadStepper from './LoadStepper.solid.tsx'
import RepsStepper from './RepsStepper.solid.tsx'

export default function SetExtras(props: {
  f: Focus
  /** The set, or one side of it. */
  of: Pick<SetRow, 'drops' | 'clusters'>
  /** A cluster set's bursts are its mini-sets. */
  cluster: boolean
  disabled: boolean
  onDrop: (index: number, drop: { w?: number; r?: number }) => void
  onBurst: (index: number, reps: number) => void
}) {
  const drops = createMemo(() => dropRows(props.of))
  const bursts = createMemo(() => burstRows(props.of))
  return (
    <div {...sx(null, x.extras)}>
      <For each={drops()} keyed={false}>
        {(drop, index) => (
          <div {...sx('focus-extra', x.extra)}>
            <span {...sx(null, x.extraName)}>{`Drop ${index + 1}`}</span>
            <LoadStepper
              f={props.f}
              extra
              label="Load"
              value={drop().w || 0}
              disabled={props.disabled}
              onChange={(value) => props.onDrop(index, { w: value })}
            />
            <RepsStepper
              f={props.f}
              extra
              value={drop().r || 0}
              disabled={props.disabled}
              onChange={(value) => props.onDrop(index, { r: value })}
            />
          </div>
        )}
      </For>
      <For each={bursts()} keyed={false}>
        {(burst, index) => (
          <div {...sx('focus-extra', x.extra)}>
            <span {...sx(null, x.extraName)}>{props.cluster ? `Mini-set ${index + 1}` : `Burst ${index + 1}`}</span>
            <RepsStepper
              f={props.f}
              extra
              value={burst().r || 0}
              disabled={props.disabled}
              onChange={(value) => props.onBurst(index, value)}
            />
            <span class="dim small">{burst().restSec}s</span>
          </div>
        )}
      </For>
    </div>
  )
}
