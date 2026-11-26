// The date field's arithmetic and words, shared by the React DateField (DateField.tsx) and the Solid
// one (DateField.solid.tsx) until the last React caller converts (migration-plan.md, B2). Every day
// is an ISO 'YYYY-MM-DD' string; `min` and `max` are ISO strings too.
import { fmtDate, weekDayOffset } from '../lib/format.ts'

export const ISO = /^\d{4}-\d{2}-\d{2}$/
const pad = (n: number) => String(n).padStart(2, '0')
export const isoOf = (y: number, m: number, d: number) => y + '-' + pad(m + 1) + '-' + pad(d)
export const monthKey = (y: number, m: number) => y + '-' + pad(m + 1)
// Day arithmetic at local noon, so a DST switch can never move it to the day before.
export const addDays = (iso: string, n: number) => {
  const d = new Date(iso + 'T12:00:00')
  d.setDate(d.getDate() + n)
  return isoOf(d.getFullYear(), d.getMonth(), d.getDate())
}
export const addMonths = (iso: string, n: number) => {
  const [y = 0, m = 1, d = 1] = iso.split('-').map(Number)
  const first = new Date(y, m - 1 + n, 1, 12)
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate()
  return isoOf(first.getFullYear(), first.getMonth(), Math.min(d, last))
}
export const clampIso = (iso: string, min?: string, max?: string) =>
  min && iso < min ? min : max && iso > max ? max : iso

/** The day the picker opens on: the value, or today, inside the range. */
export const startDay = (value: string | undefined, today: string, min?: string, max?: string) =>
  clampIso(value && ISO.test(value) ? value : today, min, max)

/** Whether a month (0-based) or a day lies outside the range. */
export const monthOut = (y: number, m: number, min?: string, max?: string) => {
  const k = monthKey(y, m)
  return !!((min && k < min.slice(0, 7)) || (max && k > max.slice(0, 7)))
}
export const dayOut = (iso: string, min?: string, max?: string) => !!((min && iso < min) || (max && iso > max))

/**
 * The day keyboard focus moves to from `focusIso` for a key in the day grid (arrows by a day or a
 * week, Page Up/Down by a month or with Shift a year, Home/End to the week's ends), inside the
 * range; null for any other key.
 */
export function keyStep(key: string, shift: boolean, focusIso: string, ws: number, min?: string, max?: string) {
  const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  const step = steps[key]
  const col = () => weekDayOffset(new Date(focusIso + 'T12:00:00').getDay(), ws)
  let next: string | null = null
  if (step) next = addDays(focusIso, step)
  else if (key === 'PageUp') next = addMonths(focusIso, shift ? -12 : -1)
  else if (key === 'PageDown') next = addMonths(focusIso, shift ? 12 : 1)
  else if (key === 'Home') next = addDays(focusIso, -col())
  else if (key === 'End') next = addDays(focusIso, 6 - col())
  return next ? clampIso(next, min, max) : null
}

/** The field's text: the day, or the placeholder. */
export const dateFieldText = (value: string | undefined, compact: boolean) =>
  ISO.test(value || '') ? fmtDate(value, !compact, true) : 'Pick a day'
