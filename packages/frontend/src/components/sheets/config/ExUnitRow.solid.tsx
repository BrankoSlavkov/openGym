/** @jsxImportSource @solidjs/web */
/* ============================ weight unit ============================ */
// An exercise's own weight unit (#657, lib/ex-unit.ts): lb dumbbells next to kg plates. Per
// exercise, not per plan, so it writes straight to S.exUnit like the plate loading below it.
// `onChange` hears the old and the new state's unit, for a sheet that holds numbers in it.
// migration-plan.md, B7 (was ExUnitRow.tsx).
import { createMemo } from 'solid-js'
import { useStore, type ProfileState } from '../../../store/useStore.ts'
import { exUnitPin, withExUnit, profileUnit } from '../../../lib/ex-unit.ts'
import { SelectRow } from '../../ui/select.solid.tsx'
import { type Ex, S, update } from '../shared/store.ts'

export default function ExUnitRow(props: {
  ex: Ex
  /** Hears the state before and after the change. */
  onChange?: (before: ProfileState, after: ProfileState) => void
}) {
  const st = useStore.select((s) => s.S)
  const pin = createMemo(() => exUnitPin(st(), props.ex.id))
  const unit = createMemo(() => profileUnit(st()))
  const set = (v: string) => {
    const before = S()
    update((s) => {
      s.exUnit = withExUnit(s.exUnit, props.ex.id, v || null)
    })
    props.onChange?.(before, S())
  }
  return (
    <>
      <div class="sect-b" style={{ 'margin-bottom': '8px' }}>
        <SelectRow
          icon="scale"
          iconTint="var(--acc)"
          title="Weight unit"
          sheetTitle="Weight unit"
          value={pin() || ''}
          onChange={set}
          options={[
            { value: '', label: `Profile default (${unit()})` },
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
      </div>
      <div class="small dim" style={{ 'margin-bottom': '18px' }}>
        {`For gyms that mix kg and lb. This exercise is shown and typed in it everywhere, plates and steps included. Totals in Stats stay in ${unit()}.`}
      </div>
    </>
  )
}
