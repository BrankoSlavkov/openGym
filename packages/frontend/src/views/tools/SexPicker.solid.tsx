/** @jsxImportSource @solidjs/web */
// Male or female, for the formulas that differ (Tools' scores and Navy body fat).
import { Segmented } from '../../components/ui.solid.ts'
import type { Sex } from './tools-model.ts'

const OPTIONS: { value: Sex; label: string }[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
]

export default function SexPicker(props: { value: Sex; onChange: (sex: Sex) => void }) {
  return <Segmented class="seg-inline tools-sex" value={props.value} onChange={props.onChange} options={OPTIONS} />
}
