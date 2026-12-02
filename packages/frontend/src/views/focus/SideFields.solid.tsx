/** @jsxImportSource @solidjs/web */
// One side of a per-side set in the Solid Focus view: its tick, load, reps, drops and bursts.
import { createMemo } from 'solid-js'
import Icon from '../../components/Icon.solid.tsx'
import type { SetSide } from '../../lib/domain-types.ts'
import { isSideSet, setSideClusterAt, setSideDropAt, setSideField } from '../../lib/workout-model.ts'
import { sx } from '../../solid/sx.ts'
import { styles as x } from '../FocusView.styles.ts'
import type { Side } from '../workout-block-types.ts'
import type { Focus } from './create-focus.solid.ts'
import LoadStepper from './LoadStepper.solid.tsx'
import RepsStepper from './RepsStepper.solid.tsx'
import SetExtras from './SetExtras.solid.tsx'

const NO_SIDE: SetSide = {}

export default function SideFields(props: { f: Focus; side: Side }) {
  const f = props.f
  // Only drawn for a per-side row (FocusSet checks).
  const row = createMemo(() => {
    const set = f.set()
    return isSideSet(set) ? set.sides[props.side] : NO_SIDE
  })
  const off = () => f.readOnly() || !!row().done
  const change = (field: 'w' | 'r', value: number) => {
    const side = props.side
    f.changeSet((set) => setSideField(set, side, field, value))
  }
  return (
    <section {...sx(null, x.side)} data-focus-side={props.side}>
      <div {...sx(null, x.sideHeader)}>
        <strong>{props.side === 'L' ? 'Left' : 'Right'}</strong>
        <button
          aria-label={props.side === 'L' ? 'Complete left side' : 'Complete right side'}
          {...sx(null, x.sideCheck, row().done && x.sideCheckDone)}
          onClick={() => f.act().completeSide(props.side)}
        >
          <Icon name="check" />
        </button>
      </div>
      <LoadStepper
        f={f}
        label={`Load (${f.unit()})`}
        value={row().w || 0}
        disabled={off()}
        onChange={(value) => change('w', value)}
      />
      <RepsStepper f={f} value={row().r || 0} disabled={off()} onChange={(value) => change('r', value)} />
      <SetExtras
        f={f}
        of={row()}
        cluster={f.set().cluster === true}
        disabled={off()}
        onDrop={(index, drop) => {
          const side = props.side
          f.changeSet((set) => setSideDropAt(set, side, index, drop))
        }}
        onBurst={(index, reps) => {
          const side = props.side
          f.changeSet((set) => setSideClusterAt(set, side, index, reps))
        }}
      />
    </section>
  )
}
