// The daily-form check-in's questions (lib/daily-form.js), shared by the React check-in
// (DailyCheckin.tsx) and the Solid one (DailyCheckin.solid.tsx) while both exist (migration-plan.md, C1).
import type { FormKey } from '../lib/daily-form.ts'
import type { DailyFormLighter } from '../lib/domain-types.ts'

// Each row: its icon, its question, and the words at both ends of the scale.
export const FORM_ROWS: Record<FormKey, () => { icon: string; label: string; lo: string; hi: string }> = {
  sleep: () => ({ icon: 'moon', label: 'Sleep', lo: 'Barely slept', hi: 'Slept like a log' }),
  energy: () => ({ icon: 'bolt', label: 'Energy', lo: 'Running on fumes', hi: 'Full of beans' }),
  sore: () => ({ icon: 'figureStrength', label: 'Soreness', lo: 'Nothing aches', hi: 'Everything aches' }),
  stress: () => ({ icon: 'cloud', label: 'Stress', lo: 'Calm', hi: 'Frazzled' }),
}

export type Answers = Record<FormKey, number | null>
export type LighterChoice = 'planned' | DailyFormLighter

/** A pip's name: the number, with the scale's words at both ends. */
export const pipLabel = (n: number, row: { lo: string; hi: string }) =>
  n === 1 ? `1, ${row.lo}` : n === 5 ? `5, ${row.hi}` : String(n)

/** The ways of going lighter this session can take, as Segmented options. */
export function lighterOptions(lighter: readonly DailyFormLighter[]) {
  const options: { value: LighterChoice; label: string }[] = [{ value: 'planned', label: 'As planned' }]
  if (lighter.includes('load')) options.push({ value: 'load', label: '10% lighter' })
  if (lighter.includes('sets')) options.push({ value: 'sets', label: 'One set fewer' })
  return options
}
