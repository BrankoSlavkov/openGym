// Helpers the Stats cards share (moved out of views/Stats.tsx).
import { LB_TO_KG } from '../../lib/recovery.ts'
import type { AppState, EntryTarget, SetRow } from '../../lib/domain-types.ts'

/** One workout's point on the exercise chart, with the sets behind it. */
export interface ExPoint {
  t: number
  y: number
  d: string | undefined
  sets: SetRow[]
  target: EntryTarget | null | undefined
}

// A field of a stored object read as found (old documents name some fields differently).
export const fieldOf = (o: object | null | undefined, key: string): unknown =>
  o ? Object.getOwnPropertyDescriptor(o, key)?.value : undefined
export const textOf = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' || v === true ? String(v) : ''

// Set 1 to 5 on the per-set chart — system colours, so each line keeps its hue in dark mode.
export const SET_COLORS = ['var(--blue)', 'var(--green)', 'var(--orange)', 'var(--purple)', 'var(--pink)']

// The date range buttons under Body weight, and since issue #511 under Exercise progress too.
// In days, 0 = everything.
export const rangeOptions = () => [
  { value: 30, label: '1M' },
  { value: 90, label: '3M' },
  { value: 365, label: '1Y' },
  { value: 0, label: 'All' },
]
// Where a range starts, in ms. Worked out once per pick rather than from each render's clock, so
// the memoised chart arrays below keep their identity (LineChart drops its hover on a new one).
export const rangeStart = (days: number) => (days ? Date.now() - days * 86400000 : 0)
// Recent workouts on Overview: three, then History has them all.
export const RECENT_ROWS = 3

// The user's own last registered bodyweight, in kg: the body-mass part of a bodyweight
// exercise's load for fatigue and for estimated effort, so both read the same set the same way.
export function profileBodyweightKg(S: AppState) {
  const entries = S.bodyweight || []
  if (!entries.length) return null
  const last = entries
    .slice()
    .sort((a, b) => String(a.d).localeCompare(String(b.d)))
    .at(-1)
  if (!last || !(last.w > 0)) return null
  return S.unit === 'lb' ? last.w * LB_TO_KG : last.w
}
