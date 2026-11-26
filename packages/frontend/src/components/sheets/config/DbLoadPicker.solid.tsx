/** @jsxImportSource @solidjs/web */
// What a dumbbell or kettlebell weight means (issue #474, lib/dumbbells.ts), in Solid
// (migration-plan.md, B3): as entered, one bell, or both together. `value` is the meaning in force
// and `onChange` stores a pick; the caller decides where. The React one (DbLoadPicker.tsx) stays for
// the exercise detail and config sheets; the picks and words are in db-load-core.ts.
import { createMemo } from 'solid-js'
import { isOneArm } from '../../../lib/dumbbells.ts'
import type { DbLoadMode } from '../../../lib/domain-types.ts'
import type { SlotCfg } from '../../../lib/history.ts'
import Segmented from '../../ui/Segmented.solid.tsx'
import type { Ex } from '../shared/store.ts'
import { DB_LOAD_OPTIONS, dbLoadNote } from './db-load-core.ts'

export default function DbLoadPicker(props: {
  ex: Ex
  cfg?: SlotCfg | null
  value: DbLoadMode
  onChange: (v: DbLoadMode) => void
}) {
  const one = createMemo(() => isOneArm({ ...(props.cfg || {}), id: props.ex.id }))
  return (
    <>
      <Segmented
        class="seg-inline"
        value={props.value}
        onChange={(v: DbLoadMode) => props.onChange(v)}
        options={DB_LOAD_OPTIONS}
      />
      <div class="small dim" style={{ margin: '8px 0 18px' }}>
        {dbLoadNote(props.value, one())}
      </div>
    </>
  )
}
