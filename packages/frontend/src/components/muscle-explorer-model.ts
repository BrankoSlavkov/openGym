// What the muscle explorer works out, for the React one (MuscleExplorer.tsx, still drawn by the
// exercise picker) and the Solid one (MuscleExplorer.solid.tsx) alike (migration-plan.md, C2).
// Framework-free: each side keeps its own state and memoizes these.
import { allExercises, equipmentOf, searchExercises } from '../lib/exercises.ts'
import { activeProfile, exAvailable } from '../lib/equipment.ts'
import { MUSCLES, MUSCLE_NAME, musclesOf } from '../lib/muscles.ts'
import {
  groupOfTerm,
  groupTerm,
  matchesTerms,
  termsWeight,
  toggleTerm,
  type MuscleGroup,
  type TermMode,
} from '../lib/muscle-filter.ts'
import { isFav, sortFavouritesFirst } from '../lib/favourites.ts'
import type { AppState, Exercise } from '../lib/domain-types.ts'

/** The Favourites chip's value in place of a body part (#669). */
export const FAV = '☆'

/** Same rule as the Library and the picker: the active equipment profile narrows the catalogue
 *  (and the per-muscle counts) unless the user asks for everything. */
export function explorerCatalog(S: AppState, showAll: boolean): Exercise[] {
  const all = allExercises(S)
  return activeProfile(S) && !showAll ? all.filter((e) => exAvailable(S, e)) : all
}

/** Exercises per muscle in one pass over the catalogue: asking musclesOf again for each of the
 *  muscles (5,632 exercises times every muscle) was a 450 ms freeze when the page opened, 1.8 s on
 *  a slow phone (QA 1.4.5). */
export function muscleCounts(catalog: readonly Exercise[]): Record<string, number> {
  const n: Record<string, number> = Object.fromEntries(MUSCLES.map((m) => [m, 0]))
  for (const e of catalog) {
    const hit = musclesOf(e)
    for (const m in hit) if (hit[m] && m in n) n[m] = (n[m] ?? 0) + 1
  }
  return n
}

/** What trains the chosen muscles and groups. One muscle keeps the catalogue's order; a group or
 *  several rank by the most-worked of them. */
export function targetedExercises(catalog: readonly Exercise[], terms: string[], match: TermMode): Exercise[] {
  if (!terms.length) return []
  const hits = catalog.filter((e) => matchesTerms(musclesOf(e), terms, match))
  if (terms.length === 1 && !groupOfTerm(terms[0])) return hits
  return hits
    .map((e, i) => [e, termsWeight(musclesOf(e), terms), i] as const)
    .sort((a, b) => b[1] - a[1] || a[2] - b[2])
    .map((x) => x[0])
}

/** The targeted exercises under the body-part (or Favourites) chip, searched. */
export function explorerBase(S: AppState, targeted: Exercise[], bp: string, q: string): Exercise[] {
  const favOn = bp === FAV
  return searchExercises(
    targeted.filter((e) => (favOn ? isFav(S, e.id) : !bp || e.bp === bp)),
    q,
  )
}

/** The equipment chips for `base` and the list they leave, favourites first (issue #6). A choice the
 *  body part narrowed away is dropped for this view only (issue #71), never forgotten. */
export function explorerList(S: AppState, base: Exercise[], eq: string) {
  const eqOpts = equipmentOf(base)
  const eqOn = eqOpts.includes(eq) ? eq : ''
  const exercises: Exercise[] = sortFavouritesFirst(eqOn ? base.filter((e) => e.eq === eqOn) : base, S)
  return { eqOpts, eqOn, exercises }
}

/** A group chip's tap: a group of one muscle is just that muscle; a group picks the whole group and
 *  opens its muscles in the strip below (or closes it, tapped again while open). */
export function pickGroupTerms(terms: string[], openGroup: string | null, g: MuscleGroup) {
  if (g.muscles.length === 1 && g.muscles[0]) return { terms: toggleTerm(terms, g.muscles[0]), openGroup }
  const term = groupTerm(g.id)
  const on = terms.includes(term)
  return { terms: toggleTerm(terms, term), openGroup: on && openGroup === g.id ? null : g.id }
}

/** Whether a group chip is on: its one muscle, or the whole group. */
export const groupChipOn = (terms: string[], g: MuscleGroup) =>
  g.muscles.length === 1 ? terms.some((term) => term === g.muscles[0]) : terms.includes(groupTerm(g.id))

/** "Exercises for Chest + Triceps": the chosen muscles and groups by name. */
export function termsTitle(terms: string[], match: TermMode) {
  const termName = (term: string) => groupOfTerm(term)?.name ?? MUSCLE_NAME[term]
  return `Exercises for ${terms.map(termName).join(match === 'all' ? ' + ' : ' / ')}`
}

/** Whether two states give the same catalogue (explorerCatalog, the Library's list): the custom
 *  exercises, merges, the names and aliases search reads (registered by the store before it
 *  changes), and the equipment filter. A Solid `select` compares with this, so an edit
 *  elsewhere in the profile does not redo the catalogue and its counts. */
export const sameCatalogInputs = (a: AppState, b: AppState) =>
  a === b ||
  (a.customEx === b.customEx &&
    a.exMerged === b.exMerged &&
    a.exAliases === b.exAliases &&
    a.exShownName === b.exShownName &&
    a.equipFilterOn === b.equipFilterOn &&
    a.activeEquipId === b.activeEquipId &&
    a.equipProfiles === b.equipProfiles)
