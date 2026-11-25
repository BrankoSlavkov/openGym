import { useStore, type ProfileState } from '../../../store/useStore.ts'
import { exUnitPin, withExUnit, profileUnit } from '../../../lib/ex-unit.ts'
import { SelectRow } from '../../ui.tsx'
import { type Ex, S, update } from '../shared/store.ts'

/* ============================ weight unit ============================ */
// An exercise's own weight unit (#657, lib/ex-unit.ts): lb dumbbells next to kg plates. Per
// exercise, not per plan, so it writes straight to S.exUnit like the plate loading below it.
// `onChange` hears the old and the new state's unit, for a sheet that holds numbers in it.
interface ExUnitRowProps {
  ex: Ex
  /** Hears the state before and after the change. */
  onChange?: (before: ProfileState, after: ProfileState) => void
}
export function ExUnitRow({ ex, onChange }: ExUnitRowProps) {
  const st = useStore((s) => s.S)
  const pin = exUnitPin(st, ex.id)
  const set = (v: string) => {
    const before = S()
    update((s) => {
      s.exUnit = withExUnit(s.exUnit, ex.id, v || null)
    })
    onChange?.(before, S())
  }
  return (
    <>
      <div className="sect-b" style={{ marginBottom: 8 }}>
        <SelectRow
          icon="scale"
          iconTint="var(--acc)"
          title="Weight unit"
          sheetTitle="Weight unit"
          value={pin || ''}
          onChange={set}
          options={[
            { value: '', label: `Profile default (${profileUnit(st)})` },
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
        />
      </div>
      <div className="small dim" style={{ marginBottom: 18 }}>
        {`For gyms that mix kg and lb. This exercise is shown and typed in it everywhere, plates and steps included. Totals in Stats stay in ${profileUnit(st)}.`}
      </div>
    </>
  )
}
