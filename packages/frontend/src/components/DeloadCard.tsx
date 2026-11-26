import { useStore } from '../store/useStore.ts'
import { fmtDate } from '../lib/format.ts'
import { deloadCycleOf, nextDeloadWeek, setDeloadEvery, setDeloadAuto, EVERY_CHOICES } from '../lib/deload-cycle.ts'
import { Row, Segmented, Switch } from './ui.tsx'

/* Settings → Advanced → Deload weeks (lib/deload-cycle.js). The Home card that says when a deload
   week is now or next, and asks when one would help, is DeloadCard.solid.tsx. */

/** Settings → Advanced: the rhythm and the automatic suggestion. */
export function DeloadRows() {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const c = deloadCycleOf(S)
  const next = c.every ? nextDeloadWeek(S) : null
  return (
    <>
      <Row
        icon="battery"
        iconTint="var(--indigo)"
        title="Deload weeks"
        subtitle={
          c.every
            ? next
              ? `Every ${c.every} weeks. Next one: week of ${fmtDate(next)}.`
              : `Every ${c.every} weeks.`
            : 'A lighter week on a rhythm, no programme needed.'
        }
      >
        <Segmented
          className="seg-inline"
          value={String(c.every)}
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
          checked={c.auto}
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
