// The words of one plate line (lib/plates.js rowLoad), shared by the set list and the focus card.
// The first line of an exercise names the bar it counts with, so a log that leaves the bar out
// (10 kg plates logged as 20 kg) sees why "5 per side" is said, and a weight under the bar says
// that instead of "Bar only" (Discord, 2026-11-04).
import { fmtPlate } from './format.ts'

// `bar`: the base is a real bar. A plate-loaded machine with a weight of its own is no "50 lb bar".
interface PlateLoad {
  underBar?: boolean
  /** Set with underBar (plates.ts rowLoad). */
  bar?: number
  barOnly?: boolean
  plates: number[]
  kind?: string
}
interface PlateTextOptions {
  unit?: string
  base?: number
  first?: boolean
  bar?: boolean
}

export function plateText(
  L?: PlateLoad | null | undefined,
  { unit, base = 0, first = false, bar = true }: PlateTextOptions = {},
) {
  if (!L) return ''
  if (L.underBar && bar) return `Lighter than the ${fmtPlate(L.bar ?? 0) + ' ' + unit} bar`
  if (L.barOnly) return 'Bar only'
  const stack = L.plates.map((w: number) => fmtPlate(w)).join(' + ') || '–'
  if (L.kind !== 'pairs') return `Load ${stack}`
  return first && bar && base > 0 ? `${stack} per side on a ${fmtPlate(base) + ' ' + unit} bar` : `${stack} per side`
}
