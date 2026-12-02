/** @jsxImportSource @solidjs/web */
import { createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { fmtDate } from '../lib/format.ts'
import { deloadCycleOf, nextDeloadWeek, setDeloadEvery, setDeloadAuto, EVERY_CHOICES } from '../lib/deload-cycle.ts'
import { Row, Segmented, Switch } from './ui.solid.ts'

/* Settings → Advanced → Deload weeks (lib/deload-cycle.js). The Home card that says when a deload
   week is now or next, and asks when one would help, is DeloadCard.solid.tsx. */

/** Settings → Advanced: the rhythm and the automatic suggestion. */
export function DeloadRows() {
  const update = useStore.getState().update
  const deloadCycle = useStore.select(({ S }) => S.deloadCycle)
  const weekStart = useStore.select(({ S }) => S.weekStart)
  const cycle = createMemo(() => deloadCycleOf({ deloadCycle: deloadCycle() }))
  const subtitle = createMemo(() => {
    const { every } = cycle()
    if (!every) return 'A lighter week on a rhythm, no programme needed.'
    const next = nextDeloadWeek({ deloadCycle: deloadCycle(), weekStart: weekStart() })
    return next ? `Every ${every} weeks. Next one: week of ${fmtDate(next)}.` : `Every ${every} weeks.`
  })
  return (
    <>
      <Row icon="battery" iconTint="var(--indigo)" title="Deload weeks" subtitle={subtitle()}>
        <Segmented
          class="seg-inline"
          value={String(cycle().every)}
          options={EVERY_CHOICES.map((n) => ({ value: String(n), label: n ? String(n) : 'Off' }))}
          onChange={(v) =>
            update((s) => {
              setDeloadEvery(s, Number(v))
            })
          }
        />
      </Row>
      <Row
        icon="sparkles"
        iconTint="var(--indigo)"
        title="Suggest a deload when I need one"
        subtitle="When your numbers dip two weeks running (and your check-ins say tired, if you log them), Home asks."
      >
        <Switch
          aria-label="Suggest a deload when I need one"
          checked={cycle().auto}
          onChange={(v) =>
            update((s) => {
              setDeloadAuto(s, v)
            })
          }
        />
      </Row>
    </>
  )
}
