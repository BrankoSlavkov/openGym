/** @jsxImportSource @solidjs/web */
// "Ends": how long a new token works (the new-token sheet and Connect).
import { TOKEN_DAYS, daysLabel } from '../../lib/api-tokens-core.ts'
import { SelectRow } from '../../components/ui.solid.ts'

const OPTIONS = TOKEN_DAYS.map((d) => ({ value: d, label: daysLabel(d) }))

export default function EndsRow(props: { value: number; onChange: (days: number) => void }) {
  return (
    <SelectRow
      icon="clock"
      iconTint="var(--grey)"
      title="Ends"
      value={props.value}
      options={OPTIONS}
      onChange={props.onChange}
    />
  )
}
