/** @jsxImportSource @solidjs/web */
// A %1RM typed digit by digit (migration-plan.md, C7b; was in Programmes.tsx): "7" on the way to
// "75" is no target yet, and saving it would clear the field under the finger. Saved once it is one
// (30 to 110), cleared on leaving it otherwise.
import { createSignal, untrack } from 'solid-js'
import { cleanPct } from '../../lib/programmes.ts'
import { sx } from '../../solid/sx.ts'
import { NumberField } from '../../components/ui.solid.ts'
import { styles } from '../Programmes.styles.ts'

export default function PctField(props: { pct: number | null; onChange: (pct: number | null) => void; label: string }) {
  // Seeded once, like the React field's useState(pct): the draft is what the finger typed.
  const [v, setV] = createSignal<number | null>(untrack(() => props.pct))
  return (
    <span
      {...sx('prog-pct', styles.progPct)}
      onFocusOut={() => {
        if (cleanPct(v()) == null) {
          setV(null)
          if (props.pct != null) props.onChange(null)
        }
      }}
    >
      <NumberField
        nullable
        value={v()}
        aria-label={props.label}
        onChange={(n) => {
          setV(n)
          if (cleanPct(n) != null) props.onChange(n)
        }}
      />
      <i>%</i>
    </span>
  )
}
