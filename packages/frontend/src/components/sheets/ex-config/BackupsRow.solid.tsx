/** @jsxImportSource @solidjs/web */
// Planned substitutes for this slot, in the routine editor's config sheet (migration-plan.md, B7):
// what the swap sheet offers first when the machine is taken. The backups sheet is still React (B8).
import { EXIDX } from '../../../lib/exercises.ts'
import { exerciseNameFor } from '../../../lib/exercise-name.ts'
import { Row } from '../../ui/list.solid.tsx'
import { backupsSheet } from '../shared/react-sheet-parts.ts'
import type { ExConfigModel } from './create-ex-config.solid.ts'

export default function BackupsRow(props: { m: ExConfigModel }) {
  const m = props.m
  const subs = () => m.c().subs || []
  return (
    <>
      <div class="sect-b" style={{ 'margin-bottom': '6px' }}>
        <Row
          icon="swap"
          iconTint="var(--teal)"
          title="Backups"
          accessory="chevron"
          value={subs().length ? String(subs().filter((id) => EXIDX[id]).length) : 'None'}
          subtitle={
            subs()
              .map((id) => EXIDX[id])
              .filter(Boolean)
              .map(exerciseNameFor)
              .join(', ') || undefined
          }
          onClick={() =>
            backupsSheet({
              ex: m.ex,
              slot: m.c(),
              routine: m.routine,
              subs: subs(),
              configs: m.c().subCfg,
              onChange: (subs, subCfg) => m.setC((x) => ({ ...x, subs, subCfg })),
            })
          }
        />
      </div>
      <div class="small dim" style={{ 'margin-bottom': '18px' }}>
        Machine taken? Pick what you’d do instead, and a swap mid-workout offers these first.
      </div>
    </>
  )
}
