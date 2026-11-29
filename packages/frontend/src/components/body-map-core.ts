// What the body map draws (migration-plan.md, D5a), shared by BodyMap.tsx (React) and
// BodyMap.solid.tsx (Solid): the geometry, fetched once for every map of either kind, each view's
// shapes and which of them is a muscle's button.
import type { RoutineSlot } from '../lib/domain-types.ts'
import type { BodyGeometry, BodyView } from '../lib/body-geometry.ts'
import { regionLevel } from '../lib/body-geometry-level.ts'
import { INERT, loadOfRoutine, MUSCLES, MUSCLE_NAME } from '../lib/muscles.ts'

/** One muscle, or several (the explorer's filter, #885). */
export type Selection = string | readonly string[] | null

/** Fixed steps for an absolute scale (the recovery views). */
export type LoadThresholds = readonly { at: number; level: number; exclusive?: boolean }[]

export interface BodyMapOptions {
  load?: Record<string, number>
  thresholds?: LoadThresholds
  levels?: Record<string, number>
  body?: string
  onMuscle?: (slug: string) => void
  selected?: Selection
}

// The geometry is ~90 KB and only some screens show a map, so it is fetched on first
// render instead of riding along in the main bundle.
let CACHE: BodyGeometry | null = null // shared across every mounted map
let PENDING: Promise<BodyGeometry> | null = null

export const cachedBodyPaths = () => CACHE

export function loadBodyPaths(): Promise<BodyGeometry> {
  PENDING = PENDING || import('../lib/body-geometry.ts').then((m) => (CACHE = m.default))
  return PENDING
}

export const isSel = (selected: Selection | undefined, slug: string) =>
  Array.isArray(selected) ? selected.includes(slug) : selected === slug

export const muscleName = (slug: string) => MUSCLE_NAME[slug as keyof typeof MUSCLE_NAME]

/** A muscle shape's classes: its shade step, and whether it is picked. */
export const muscleClass = (
  levels: Record<string, number>,
  slug: string,
  view: BodyView,
  selected: Selection | undefined,
) => 'bm-m l' + regionLevel(levels, slug, view) + (isSel(selected, slug) ? ' sel' : '')

export interface MuscleShape {
  key: string
  slug: string
  d: string
  /** Whether this shape is the muscle's one button on a tappable map. */
  lead: boolean
}

// A muscle is drawn as several shapes (two forearms, six serratus slips, and again on the back):
// every one takes a tap, but only one of them is the button a keyboard and a screen reader meet,
// so the map has one "Forearms" and not fourteen (P4). `silent`: muscles the other view names.
export function viewShapes(
  view: BodyView,
  silent?: (slug: string) => boolean,
): { outline: { key: string; d: string }[]; muscles: MuscleShape[] } {
  return {
    outline: INERT.flatMap((slug) => (view.p[slug] || []).map((d, i) => ({ key: slug + i, d }))),
    muscles: MUSCLES.flatMap((slug) =>
      (view.p[slug] || []).map((d, i) => ({ key: slug + i, slug, d, lead: i === 0 && !silent?.(slug) })),
    ),
  }
}

/** Enter or Space on a muscle's button (Space would scroll the page). */
export function activateMuscle(
  event: { key: string; preventDefault: () => void },
  slug: string,
  onMuscle?: (slug: string) => void,
) {
  if (event.key !== 'Enter' && event.key !== ' ') return
  if (event.key === ' ') event.preventDefault()
  onMuscle?.(slug)
}

/** The thumbnail's load, over one or more routines; null when they hit nothing yet. */
export function routinesLoad(
  routines: readonly ({ ex?: RoutineSlot[] } | null | undefined)[],
): Record<string, number> | null {
  const load: Record<string, number> = loadOfRoutine({ ex: routines.flatMap((r) => r?.ex || []) })
  return Object.values(load).some((v) => v > 0) ? load : null
}
