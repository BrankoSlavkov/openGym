/** @jsxImportSource @solidjs/web */
// The kg/lb switch over a per-unit list (migration-plan.md, B1; the React useListUnit went with the
// last React list editor in B3). `st()` is the profile read as the picked unit's list; the switch shows
// only while some exercise uses the other unit (or the other one is picked).
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import { profileUnit } from '../../../lib/ex-unit.ts'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import Segmented from '../../ui/Segmented.solid.tsx'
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
