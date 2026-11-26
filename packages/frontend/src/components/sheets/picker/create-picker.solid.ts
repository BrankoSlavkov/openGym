// The exercise picker's state and its lists (Solid, migration-plan.md B6; was ExercisePicker.tsx). Each
// filter step is its own memo, so a keystroke redoes the search once and a chip redoes only what
// follows it; the rows are drawn by a keyed <For>, so a row that stays in the list is kept.
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../../store/useStore.ts'
import {
  EXIDX,
  allExercises,
  byCategory,
  equipmentOf,
  searchExercises,
  similarExercises,
} from '../../../lib/exercises.ts'
import { activeProfile, exAvailable } from '../../../lib/equipment.ts'
import { exerciseNameFor } from '../../../lib/exercise-name.ts'
import { isFav, sortFavouritesFirst, sortYoursFirst, usageOf } from '../../../lib/favourites.ts'
import { sameMuscleFirst, swapMuscleOf } from '../../../lib/similar-exercises.ts'
import { relatedSubstitutes, suggestedSubstitutes } from '../../../lib/exercise-substitutes.ts'
import { sameCatalogInputs } from '../../muscle-explorer-model.ts'
import type { Exercise } from '../../../lib/domain-types.ts'

/** The swap pickers' own scope (#473): exercises sharing the swapped exercise's target muscle. */
export const SAME = '≈'
export const PAGE = 50

/** What the picker is opened with; read once, they never change while it is open. */
export interface PickerSetup {
  like?: string | null
  backups?: readonly string[] | null
}

export function createPicker(setup: PickerSetup) {
  const like = setup.like || null
  const st = useStore.select((s) => s.S)
  const catalogS = useStore.select((s) => s.S, sameCatalogInputs)
  const usageS = useStore.select(
    (s) => s.S,
    (a, b) => a.routines === b.routines && a.workouts === b.workouts,
  )
  // Exercises already used in your routines or past workouts (the "Chosen" filter and a marker).
  const usage = createMemo(() => usageOf(usageS()))
  const allEx = createMemo(() => allExercises(catalogS()))
  const all = createMemo(() => allEx().filter((e) => e.id !== like))
  // What a swap is away from: the picker opens on what trains the same muscle, if anything you can
  // use does, and "All" is one tap back to everything. Suggested substitutes (#674) lead the list.
  const likeEx = createMemo(() => (like ? EXIDX[like] || allEx().find((e) => e.id === like) || null : null))
  const sameAll = createMemo(() => sameMuscleFirst(allEx(), likeEx()))
  // A muscle nothing else trains gets no chip at all rather than one that lists nothing.
  const likeTg = createMemo(() => (swapMuscleOf(likeEx()) && sameAll().length ? swapMuscleOf(likeEx()) : ''))
  const backupList = createMemo(() => {
    catalogS()
    return (setup.backups || []).map((id) => EXIDX[id]).filter((e): e is Exercise => !!e)
  })

  // '' = all, '★' = chosen, '☆' = favourites, '≈' = same muscle, else a body part
  const [bp, setBp] = createSignal(
    untrack(() => {
      if (!likeTg()) return ''
      const S = st()
      const prof = activeProfile(S)
      return sameAll().some((e) => !prof || exAvailable(S, e)) ? SAME : ''
    }),
  )
  const [q, setQ] = createSignal('')
  const [eq, setEq] = createSignal('') // '' = any equipment
  const [cat, setCat] = createSignal('') // '' = any type
  const [showAll, setShowAll] = createSignal(false)
  // The gym a swap's list is filtered for (#674): null follows the active gym from Settings, '' is
  // all equipment, else a profile's id. It only filters this list; Settings keeps your real gym.
  const [gym, setGym] = createSignal<string | null>(null)
  const [shown, setShown] = createSignal(PAGE)

  const gymS = createMemo(() => {
    const S = st()
    const g = gym()
    return g == null ? S : { ...S, equipFilterOn: !!g, activeEquipId: g || S.activeEquipId }
  })
  const profile = createMemo(() => activeProfile(gymS()))
  const gymOn = () => !!profile() && !showAll()
  const searching = createMemo(() => !!q().trim())
  const special = createMemo(() => bp() === '★' || bp() === '☆')

  const scoped = createMemo(() => {
    const b = bp()
    if (b === SAME) return sameMuscleFirst(all(), likeEx())
    if (b === '★') {
      const u = usage()
      return all().filter((e) => u[e.id])
    }
    if (b === '☆') {
      const S = st()
      return all().filter((e) => isFav(S, e.id))
    }
    return b ? all().filter((e) => e.bp === b) : all()
  })
  const inPart = createMemo(() => {
    const found = searchExercises(scoped(), q())
    if (bp() !== '★') return found
    const u = usage()
    return [...found].sort(
      (a, b) => (u[b.id] ?? 0) - (u[a.id] ?? 0) || exerciseNameFor(a).localeCompare(exerciseNameFor(b)),
    )
  })
  // The Library's Type row (issue #521), with its fallback: a type the search or muscle group
  // narrowed away is ignored for this view, not forgotten.
  const byCat = createMemo(() => byCategory(inPart(), cat()))
  const eqFiltered = createMemo(() => {
    const list = byCat().list
    if (!gymOn()) return list
    const S = gymS()
    return list.filter((e) => exAvailable(S, e))
  })
  // What a search found that the gym leaves out, counted under the results.
  const gymHidden = createMemo(() => (searching() ? byCat().list.length - eqFiltered().length : 0))
  const eqOpts = createMemo(() => equipmentOf(eqFiltered()))
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = createMemo(() => (eqOpts().includes(eq()) ? eq() : ''))
  // Favourites float to the top (issue #6); while searching, what you have logged or planned follows
  // right after them. On the same-muscle list the equipment order wins.
  const ranked = createMemo(() => {
    const e = eqOn()
    const narrowedList = e ? eqFiltered().filter((x) => x.eq === e) : eqFiltered()
    return searching() ? sortYoursFirst(narrowedList, st(), usage()) : sortFavouritesFirst(narrowedList, st())
  })
  const list = createMemo(() => (bp() === SAME ? sameMuscleFirst(ranked(), likeEx()) : ranked()))
  const showSuggestions = createMemo(() => !!like && !searching() && !special())
  // A planned backup is already listed first, so it is not suggested a second time.
  const pool = createMemo(() => {
    const b = backupList()
    return b.length && !searching() ? list().filter((e) => !b.includes(e)) : list()
  })
  const closeMatches = createMemo(() => (showSuggestions() ? suggestedSubstitutes(pool(), likeEx()) : []))
  const suggested = createMemo(() =>
    closeMatches().length ? closeMatches() : showSuggestions() ? relatedSubstitutes(pool(), likeEx()) : [],
  )
  const remaining = createMemo(() => {
    const s = suggested()
    return s.length ? list().filter((e) => !s.includes(e)) : list()
  })
  const page = createMemo(() => remaining().slice(0, shown()))
  // The Library's live result count (GitLab !31): how many are left.
  const narrowed = createMemo(() => !!(searching() || bp() || eqOn() || byCat().on))

  // Close but not exact, under the results once you have scrolled to their end. Worked out a beat
  // behind the typing (React's useDeferredValue): the list itself never waits for it.
  const [qLate, setQLate] = createSignal('')
  createEffect(q, (v) => {
    const t = setTimeout(() => setQLate(v), 0)
    return () => clearTimeout(t)
  })
  const similar = createMemo(() => {
    const text = q()
    const f = list()
    if (!text.trim() || qLate() !== text || special() || f.length > shown()) return []
    const b = bp()
    const S = gymS()
    const on = gymOn()
    const from = all().filter((e) => (!on || exAvailable(S, e)) && (b === SAME || !b || e.bp === b))
    return similarExercises(from, text, f, f.length ? 12 : 30)
  })

  const again = () => setShown(PAGE)
  return {
    like,
    st,
    usage,
    all,
    likeEx,
    likeTg,
    backupList,
    q,
    bp,
    showAll,
    shown,
    profile,
    catOpts: () => byCat().opts,
    catOn: () => byCat().on,
    eqOpts,
    eqOn,
    list,
    page,
    remaining,
    suggested,
    closeMatches,
    showSuggestions,
    similar,
    gymHidden,
    narrowed,
    special,
    searching,
    chosenCount: () => Object.keys(usage()).length,
    favCount: () => (st().favEx || []).length,
    setQuery(v: string) {
      setQ(v)
      again()
    },
    /** A scope chip. The favourites and chosen views drop the equipment filter (cross-body-part). */
    setScope(b: string, clearEq = false) {
      setBp(b)
      if (clearEq) setEq('')
      again()
    },
    setCat(c: string) {
      setCat(c)
      again()
    },
    setEq(e: string) {
      setEq(e)
      again()
    },
    setGym(id: string) {
      setGym(id)
      setShowAll(false)
      setEq('')
      setCat('')
      again()
    },
    toggleShowAll() {
      setShowAll((v) => !v)
    },
    showAllEquipment() {
      setShowAll(true)
    },
    more() {
      setShown((n) => n + PAGE)
    },
  }
}

export type Picker = ReturnType<typeof createPicker>
