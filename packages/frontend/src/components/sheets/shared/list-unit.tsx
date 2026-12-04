// The kg/lb switch for a per-unit list. `st()` is the profile's list in the selected unit.
// The switch shows when an exercise uses the other unit or that unit is picked.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { profileUnit } from '../../../lib/ex-unit.ts'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import Segmented from '../../ui/Segmented.tsx'
import { listStateIn, otherUnitInUse } from './gym-list-core.ts'

export function createListUnit() {
  const live = useStore.select((s) => s.S)
  const home = createMemo(() => profileUnit(live()))
  const [unit, setUnit] = createSignal<WeightUnit>(untrack(home))
  const st = createMemo(() => listStateIn(live(), unit()))
  const shown = createMemo(() => otherUnitInUse(live()) || unit() !== home())
  return { st, unit, setUnit, shown }
}

export default function ListUnitSwitch(props: { list: ReturnType<typeof createListUnit> }) {
  return (
    <Show when={props.list.shown()}>
      <Segmented
        class="seg-inline"
        value={props.list.unit()}
        onChange={(v: WeightUnit) => props.list.setUnit(v)}
        options={[
          { value: 'kg', label: 'kg' },
          { value: 'lb', label: 'lb' },
        ]}
      />
    </Show>
  )
}
