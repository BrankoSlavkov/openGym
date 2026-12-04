// Labels and colours for the cardio effort chip.
import { fmtNum } from '../../lib/format.ts'
import { effortColor } from '../../lib/effort.ts'

interface CardioEffortView {
  rated: boolean
  tint: string | null
  text: string
  label: string
}

/** "Rate it" until rated, then "RPE 7", tinted like every other effort value. */
export function cardioEffortView(value: number | null | undefined): CardioEffortView {
  if (value == null) return { rated: false, tint: null, text: 'Rate it', label: 'Rate how hard it felt' }
  return {
    rated: true,
    tint: effortColor(10 - value),
    text: `RPE ${fmtNum(value)}`,
    label: `How hard it felt: RPE ${fmtNum(value)}`,
  }
}
