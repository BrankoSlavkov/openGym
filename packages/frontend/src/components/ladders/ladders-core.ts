// Skill ladders (lib/ladders.ts): what the ladder sheets do with them, framework-free
// (migration-plan.md, E1; the sheets are ladders/*.solid.tsx). Bodyweight chains from easier to
// harder; Train it puts the next rung into a routine on the Skill ladder rule (lib/progression.ts),
// which names the rung after it once every set hits the top.
import { useStore } from '../../store/useStore.ts'
import { uid } from '../../lib/format.ts'
import { deleteLadder, saveLadder, STEPS_MAX, type LadderDef } from '../../lib/ladders.ts'
import { LADDER_TOP, LADDER_BOTTOM } from '../../lib/progression.ts'
import { DEFAULT_GLYPH } from '../../lib/glyphs.ts'
import type { ExerciseId, Routine, RoutineSlot } from '../../lib/domain-types.ts'

// The built-in chains' names.
const NAME: Record<string, string | undefined> = {
  'push-up': 'Push-up ladder',
  'pull-up': 'Pull-up ladder',
  dip: 'Dip ladder',
  squat: 'Single-leg squat ladder',
  hinge: 'Hinge ladder',
  core: 'Core ladder',
  handstand: 'Handstand ladder',
}
export const ladderName = (l: LadderDef): string => (l.own ? (l.name ?? '') : NAME[l.id] || l.id)

/** A ladder's key in a list: your own and a built-in one may share an id. */
export const ladderKey = (l: LadderDef) => (l.own ? 'own:' : '') + l.id

/** A rung as it starts in a routine: three sets climbing from 5 to 12 reps on the ladder rule. */
export const rungEntry = (id: ExerciseId): RoutineSlot => ({
  id,
  sets: 3,
  reps: LADDER_TOP,
  repsMin: LADDER_BOTTOM,
  weight: 0,
  mode: 'reps',
  bodyweight: true,
  prog: 'ladder',
})

/**
 * Puts rung `id` of `ladder` into routine `rid` ('_new' makes one named after the ladder). A rung of
 * this ladder already in the routine moves up instead of a second one joining. Returns the routine's name.
 */
export function putRung(ladder: LadderDef, id: ExerciseId, rid: string): string {
  let name = ''
  useStore.getState().update((s) => {
    let r: Routine | undefined = rid === '_new' ? undefined : s.routines.find((x) => x.id === rid)
    if (!r) {
      const made: Routine = { id: uid(), name: ladderName(ladder), emoji: DEFAULT_GLYPH, ex: [] }
      s.routines.push(made)
      r = made
    }
    const at = r.ex.findIndex((e) => ladder.steps.includes(e.id))
    const had = r.ex[at]
    if (had) r.ex[at] = { ...had, ...rungEntry(id), sets: had.sets || 3 }
    else r.ex.push(rungEntry(id))
    name = r.name
  })
  return name
}

/** Where a ladder stands: the highest rung reached (-1: none) and the one to train next. */
export function ladderProgress(top: number, steps: number) {
  return {
    next: Math.min(steps - 1, top + 1),
    text: top < 0 ? 'Not started' : top >= steps - 1 ? 'Top rung reached' : `Rung ${top + 1} of ${steps}`,
  }
}

/** A rung's state on the card. */
export const rungState = (i: number, top: number, next: number) => (i <= top ? 'done' : i === next ? 'next' : 'todo')

/** The rungs with the one at `i` moved `d` places (unchanged at either end). */
export function moveRung(list: readonly ExerciseId[], i: number, d: number): ExerciseId[] {
  const n = [...list]
  const j = i + d
  const a = n[i]
  const b = n[j]
  if (j < 0 || j >= n.length || a === undefined || b === undefined) return n
  n[i] = b
  n[j] = a
  return n
}

/** The rungs with `id` added at the end, unless it is there already or the ladder is full. */
export const addRung = (list: readonly ExerciseId[], id: ExerciseId): ExerciseId[] =>
  list.includes(id) || list.length >= STEPS_MAX ? [...list] : [...list, id]

/** Saves your own ladder; false when it has fewer than two rungs. */
export function saveOwnLadder(id: string | undefined, name: string, steps: ExerciseId[]): boolean {
  let ok: LadderDef | null = null
  useStore.getState().update((s) => {
    ok = saveLadder(s, { id, name, steps })
  })
  return !!ok
}

export const deleteOwnLadder = (id: string) =>
  useStore.getState().update((s) => {
    deleteLadder(s, id)
  })
