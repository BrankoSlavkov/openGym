// The muscle explorer's state and what it derives (Solid, migration-plan.md C2), one object its parts
// share. The rules are muscle-explorer-model.ts, shared with the React explorer. The filter (#885,
// #900, lib/muscle-filter.ts): muscles and groups, AND by default. A group chip picks the whole group
// and opens its muscles in the strip below, to pick one instead.
import { createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { activeProfile } from '../../lib/equipment.ts'
import { shownMuscles, toggleTerm, type MuscleGroup, type TermMode } from '../../lib/muscle-filter.ts'
import { favIds, isFav } from '../../lib/favourites.ts'
import {
  FAV,
  explorerBase,
  explorerCatalog,
  explorerList,
  muscleCounts,
  pickGroupTerms,
  sameCatalogInputs,
  targetedExercises,
} from '../muscle-explorer-model.ts'

export const PAGE = 40

export function createExplorer(initial: () => string | null | undefined) {
  const st = useStore.select((s) => s.S)
  // Only what the catalogue depends on: logging a weight or starring an exercise does not redo it.
  const catalogS = useStore.select((s) => s.S, sameCatalogInputs)
  const [terms, setTerms] = createSignal<string[]>(untrack(() => (initial() ? [initial() as string] : [])))
  const [match, setMatch] = createSignal<TermMode>('all')
  const [openGroup, setOpenGroup] = createSignal<string | null>(null)
  const [q, setQ] = createSignal('')
  const [bp, setBp] = createSignal('')
  const [eq, setEq] = createSignal('')
  const [shown, setShown] = createSignal(PAGE)
  // Ignore the active equipment profile for this session.
  const [showAll, setShowAll] = createSignal(false)

  const profile = createMemo(() => activeProfile(st()))
  const catalog = createMemo(() => explorerCatalog(catalogS(), showAll()))
  const counts = createMemo(() => muscleCounts(catalog()))
  const targeted = createMemo(() => targetedExercises(catalog(), terms(), match()))
  const lit = createMemo(() => shownMuscles(terms()))
  const favHere = createMemo(() => targeted().filter((e) => isFav(st(), e.id)).length)
  const hasFavs = createMemo(() => favIds(st()).length > 0)
  const base = createMemo(() => explorerBase(st(), targeted(), bp(), q()))
  const list = createMemo(() => explorerList(st(), base(), eq()))
  const exercises = () => list().exercises
  const page = createMemo(() => exercises().slice(0, shown()))
  // The live count and the × of the Library's search (#338): the count while a search or a filter
  // narrows the muscle's list, the × while there is text.
  const narrowed = createMemo(() => !!(q().trim() || bp() || list().eqOn || terms().length > 1))

  const reset = () => {
    setEq('')
    setShown(PAGE)
  }
  return {
    terms,
    match,
    openGroup,
    q,
    bp,
    showAll,
    profile,
    counts,
    lit,
    favHere,
    hasFavs,
    list,
    exercises,
    page,
    shown,
    narrowed,
    favOn: () => bp() === FAV,
    pick(muscle: string) {
      setTerms((cur) => toggleTerm(cur, muscle))
      reset()
    },
    pickGroup(g: MuscleGroup) {
      const next = pickGroupTerms(terms(), openGroup(), g)
      setTerms(next.terms)
      setOpenGroup(next.openGroup)
      reset()
    },
    clearAll() {
      setTerms([])
      setOpenGroup(null)
      reset()
    },
    setMatch(v: TermMode) {
      setMatch(v)
      setShown(PAGE)
    },
    setQuery(v: string) {
      setQ(v)
      setShown(PAGE)
    },
    /** A body-part chip (or FAV); "All" and Favourites clear the equipment too (`clearEq`). */
    setBp(b: string, clearEq: boolean) {
      setBp(b)
      if (clearEq) setEq('')
      setShown(PAGE)
    },
    setEq(x: string) {
      setEq(x)
      setShown(PAGE)
    },
    toggleShowAll() {
      setShowAll((v) => !v)
      reset()
    },
    more() {
      setShown((n) => n + PAGE)
    },
  }
}

export type Explorer = ReturnType<typeof createExplorer>
