import { Segmented } from '../../ui.tsx'
import { isOneArm } from '../../../lib/dumbbells.ts'
import type { DbLoadMode } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import type { Ex } from '../shared/store.ts'

// What a dumbbell or kettlebell weight means (issue #474, lib/dumbbells.ts): as entered (the
// default, how every set before this was counted), one bell, or both together. `value` is the
// meaning in force and `onChange` stores a pick; the caller decides where (the routine's slot or
// the exercise's own default). The line under it says what the pick does to the numbers.
interface DbLoadPickerProps {
  ex: Ex
  cfg?: SlotCfg | null
  value: DbLoadMode
  onChange: (v: DbLoadMode) => void
}
export function DbLoadPicker({ ex, cfg, value, onChange }: DbLoadPickerProps) {
  const one = isOneArm({ ...(cfg || {}), id: ex.id })
  return (
    <>
      <Segmented
        className="seg-inline"
        value={value}
        onChange={onChange}
        options={[
          { value: 'as', label: 'As entered' },
          { value: 'each', label: 'Each' },
          { value: 'total', label: 'Both' },
        ]}
      />
      <div className="small dim" style={{ margin: '8px 0 18px' }}>
        {value === 'each'
          ? one
            ? 'The weight of the one you hold. One arm, so it counts once.'
            : 'The weight of one, so 20 means 20 in each hand. Volume counts both.'
          : value === 'total'
            ? 'Both together, so 40 means two 20s.'
            : 'Counted as you type it, the way it always was.'}
      </div>
    </>
  )
}
