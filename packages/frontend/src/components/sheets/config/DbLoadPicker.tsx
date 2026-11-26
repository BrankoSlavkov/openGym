import { Segmented } from '../../ui.tsx'
import { isOneArm } from '../../../lib/dumbbells.ts'
import type { DbLoadMode } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import type { Ex } from '../shared/store.ts'
import { DB_LOAD_OPTIONS, dbLoadNote } from './db-load-core.ts'

// What a dumbbell or kettlebell weight means (issue #474, lib/dumbbells.ts): as entered (the
// default, how every set before this was counted), one bell, or both together. `value` is the
// meaning in force and `onChange` stores a pick; the caller decides where (the routine's slot or
// the exercise's own default). The line under it says what the pick does to the numbers. Picks and
// words are in db-load-core.ts, shared with DbLoadPicker.solid.tsx (B3).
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
      <Segmented className="seg-inline" value={value} onChange={onChange} options={DB_LOAD_OPTIONS} />
      <div className="small dim" style={{ margin: '8px 0 18px' }}>
        {dbLoadNote(value, one)}
      </div>
    </>
  )
}
