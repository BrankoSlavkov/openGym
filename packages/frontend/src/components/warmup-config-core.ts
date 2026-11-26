// The warm-up part of an exercise's settings (#156, #525), framework-free: the five choices, what
// picking one does to the slot, the preview line and the note under it. The rules live in
// lib/warmup-ramp.ts; this only edits the slot's `warmup`, `warmupRows` and the older `warmupSets`
// count. Drawn by WarmupConfig.solid.tsx (migration-plan.md, B7; was WarmupConfig.tsx).
import { fmtNum } from '../lib/format.ts'
import type { AppState, EntryTarget, OwnWarmupRow, WarmupMode, WeightUnit } from '../lib/domain-types.ts'
import { barFloor } from '../lib/history.ts'
import { dropGrid } from '../lib/plates.ts'
import { warmupModeOf, warmupBlock, autoRungs, MAX_OWN_WARMUPS, OWN_PCT_MAX } from '../lib/warmup-ramp.ts'
import { isWarmupRow } from '../lib/workout-model.ts'

export type Choice = WarmupMode | 'count' | 'default'

export const LB_KG = 0.45359237

/** Which of the five choices the sheet shows for a config. */
export const warmupChoiceOf = (c: EntryTarget): Choice =>
  warmupModeOf(c) || ((Math.round(c.warmupSets ?? 0) || 0) > 0 ? 'count' : 'default')

/** The config with `choice` picked: the keys of the others cleared, a block of your own seeded. */
export function withWarmupChoice(c: EntryTarget, choice: Choice, seedRows: OwnWarmupRow[]): EntryTarget {
  const { warmup: _w, warmupRows, warmupSets: _s, ...rest } = c
  if (choice === 'default') return rest
  if (choice === 'count') return { ...rest, warmupSets: Math.max(1, Math.round(c.warmupSets ?? 0) || 2) }
  if (choice === 'own') return { ...rest, warmup: 'own', warmupRows: warmupRows?.length ? warmupRows : seedRows }
  return { ...rest, warmup: choice }
}

/** A block of your own starts from what Auto would do, so there is something to edit. */
export function seedRows(work: number, kg: number, bar: number, compound: boolean, bw: boolean): OwnWarmupRow[] {
  const rungs = autoRungs({ work: work || 100, kg: kg || 100, bar, compound, bw })
  return (rungs.length ? rungs : [{ wp: 50, r: 10 }]).slice(0, MAX_OWN_WARMUPS)
}

/** The rows today's work weight would open with, as "20 × 10 · 40 × 5". Null when there is none to show. */
export function previewLine(st: AppState, cfg: EntryTarget & { id: string }, work: number, unit: WeightUnit) {
  if (!(work > 0)) return null
  const rows = warmupBlock(st, cfg, [{ w: work, r: cfg.reps || 5 }], {
    grid: dropGrid(st, cfg),
    floor: barFloor(st, cfg.id),
    unit,
  })
  if (!rows) return null
  if (!rows.length) return `Nothing at ${fmtNum(work)} ${unit}: that one starts cold.`
  return rows
    .filter(isWarmupRow)
    .map((r) => fmtNum(r.w ?? 0) + ' × ' + (r.sides ? r.sides.L.r : r.r))
    .join(' · ')
}

export const warmupOptions = (defaultLabel: string): { value: Choice; label: string; subtitle: string }[] => [
  { value: 'default', label: defaultLabel, subtitle: 'Follows Settings → Workout → Automatic warm-ups.' },
  {
    value: 'auto',
    label: 'Auto',
    subtitle: 'Ramped from the work weight: more rungs when it is heavy, fewer when it is light.',
  },
  {
    value: 'own',
    label: 'My own',
    subtitle: 'Your rows, as a share of the work weight, so they grow with it.',
  },
  {
    value: 'count',
    label: 'A number of ramp sets',
    subtitle: 'Each one closes half the gap to the work weight.',
  },
  { value: 'none', label: 'None', subtitle: 'Straight into the work sets.' },
]

/** A row's share, typed: 0 or less is the bar on a barbell lift, the body alone otherwise. */
export const withRowPct = (x: OwnWarmupRow, v: number, floor: number): OwnWarmupRow =>
  v <= 0 ? (floor > 0 ? { wb: true, r: x.r } : { wp: 0, r: x.r }) : { wp: Math.max(5, v), r: x.r }

/** The row "Add a warm-up" adds: a step heavier and fewer reps than the last. */
export const nextOwnRow = (rows: OwnWarmupRow[]): OwnWarmupRow => {
  const last = rows[rows.length - 1]
  return last
    ? { wp: Math.min(OWN_PCT_MAX, (last.wb ? 40 : (last.wp ?? 0)) + 20), r: Math.max(1, last.r - 2) }
    : { wp: 50, r: 8 }
}

export const pctLabel = (r: OwnWarmupRow) => (r.wb ? 'Bar' : r.wp === 0 ? 'Body' : `${r.wp}%`)

/** The line under the choice. Settings > Units can count warm-ups in volume (#719); records and progression never do. */
export function warmupNote(o: {
  preview: string | null
  work: number
  unit: WeightUnit
  choice: Choice
  followsAuto: boolean
  volume: boolean
  assisted: boolean
}): string {
  if (o.preview) return `With ${fmtNum(o.work)} ${o.unit} today: ${o.preview}`
  if (o.choice === 'count')
    return o.volume
      ? o.assisted
        ? 'Added before your work sets. They count in your volume (Settings), but stay out of records and progression. On an assistance machine each one has more help than the work set, stepping down toward it, and you can still change any of them mid-session.'
        : 'Added before your work sets. They count in your volume (Settings), but stay out of records and progression. Each one closes half the gap to the work weight, never below the bar on a barbell lift, and you can still change any of them mid-session.'
      : o.assisted
        ? 'Added before your work sets and left out of volume, records and progression. On an assistance machine each one has more help than the work set, stepping down toward it, and you can still change any of them mid-session.'
        : 'Added before your work sets and left out of volume, records and progression. Each one closes half the gap to the work weight, never below the bar on a barbell lift, and you can still change any of them mid-session.'
  if (o.choice === 'none' || (o.choice === 'default' && !o.followsAuto))
    return 'Ramp-up sets added before the work sets, so you do not have to add them by hand each session.'
  return 'Built from your work weight when the workout starts.'
}
