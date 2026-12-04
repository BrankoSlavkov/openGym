// The Library's state and its list (Solid, migration-plan.md C2). Each step is its own memo, so a
// keystroke redoes the search once and a filter chip redoes only what follows it; the rows are drawn
// by a keyed <For> over `page`, so a row that stays in the list is kept, not drawn again.
import { createEffect, createMemo, createSignal } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { allExercises, byCategory, equipmentOf, searchExercises, similarExercises } from '../../lib/exercises.ts'
import { activeProfile, exAvailable } from '../../lib/equipment.ts'
import { sortFavouritesFirst, sortYoursFirst, usageOf } from '../../lib/favourites.ts'
import { sameCatalogInputs } from '../../components/muscle-explorer-model.ts'
import type { AppState, Exercise } from '../../lib/domain-types.ts'

export const PAGE = 40

/** What the Filters sheet offers for a type and equipment choice, and what of it is on. */
export interface FilterChoice {
  catOpts: string[]
  catOn: string
  eqOpts: string[]
  eqOn: string
}

const gymFilter = (S: AppState, list: Exercise[], on: boolean) => (on ? list.filter((e) => exAvailable(S, e)) : list)

export function createLibrary() {
  const st = useStore.select((s) => s.S)
  const catalogS = useStore.select((s) => s.S, sameCatalogInputs)
  const usageS = useStore.select(
    (s) => s.S,
    (a, b) => a.routines === b.routines && a.workouts === b.workouts,
  )
  const [q, setQ] = createSignal('')
  const [bp, setBp] = createSignal('')
  const [eq, setEq] = createSignal('')
  const [cat, setCat] = createSignal('')
  // Ignore the active equipment profile for this session.
  const [showAll, setShowAll] = createSignal(false)
  const [shown, setShown] = createSignal(PAGE)

  const all = createMemo(() => allExercises(catalogS()))
  const profile = createMemo(() => activeProfile(st()))
  const gymOn = () => !!profile() && !showAll()
  const inPart = createMemo(() => {
    const b = bp()
    return searchExercises(b ? all().filter((e) => e.bp === b) : all(), q())
  })
  // Kind of exercise (strength, stretching, cardio...), the same fallback as equipment below: a
  // choice the search or body part has narrowed away is ignored for now, never a dead end.
  const byCat = createMemo(() => byCategory(inPart(), cat()))
  const eqFiltered = createMemo(() => gymFilter(st(), byCat().list, gymOn()))
  // What a search found that the gym leaves out, counted under the results.
  const gymHidden = createMemo(() => (q().trim() ? byCat().list.length - eqFiltered().length : 0))
  const eqOpts = createMemo(() => equipmentOf(eqFiltered()))
  // Drop the equipment filter if the search narrowed it away, so you never hit a dead end.
  const eqOn = createMemo(() => (eqOpts().includes(eq()) ? eq() : ''))
  const searching = createMemo(() => !!q().trim())
  const usage = createMemo(() => (searching() ? usageOf(usageS()) : null))
  // Favourites float to the top of whatever the filters left (issue #6), the rest keeps its order;
  // while searching, the exercises you have logged or planned follow right after them.
  const list = createMemo(() => {
    const e = eqOn()
    const narrowed = e ? eqFiltered().filter((x) => x.eq === e) : eqFiltered()
    const u = usage()
    return u ? sortYoursFirst(narrowed, st(), u) : sortFavouritesFirst(narrowed, st())
  })
  const page = createMemo(() => list().slice(0, shown()))
  // A live count at the end of the search field while a search or filter narrows the list.
  const narrowed = createMemo(() => !!(q().trim() || bp() || eqOn() || byCat().on))

  // Close but not exact (a typo too many, most of the words, a similar name), under the results once
  // they are all on screen, so a search almost never ends on "No match". Worked out a beat behind the
  // typing (React's useDeferredValue): the list itself never waits for it.
  const [qLate, setQLate] = createSignal('')
  createEffect(q, (v) => {
    const t = setTimeout(() => setQLate(v), 0)
    return () => clearTimeout(t)
  })
  const similar = createMemo(() => {
    const text = q()
    const f = list()
    if (!text.trim() || qLate() !== text || f.length > shown()) return []
    const b = bp()
    const S = st()
    const pool = all().filter((e) => (!b || e.bp === b) && (!gymOn() || exAvailable(S, e)))
    return similarExercises(pool, text, f, f.length ? 12 : 30)
  })

  // Type and equipment live in the Filters sheet (P7). It works out its own options from the same
  // search and body part, so a choice it offers is never a dead end either.
  const filtersFor = (c: string, e: string): FilterChoice => {
    const by = byCategory(inPart(), c)
    const opts = equipmentOf(gymFilter(st(), by.list, gymOn()))
    return { catOpts: by.opts, catOn: by.on, eqOpts: opts, eqOn: opts.includes(e) ? e : '' }
  }

  const again = () => setShown(PAGE)
  return {
    q,
    bp,
    showAll,
    shown,
    profile,
    catOn: () => byCat().on,
    eqOn,
    list,
    page,
    similar,
    gymHidden,
    narrowed,
    filtersFor,
    setQuery(v: string) {
      setQ(v)
      again()
    },
    /** A body-part chip: tapping the chosen one again shows them all. */
    toggleBp(b: string) {
      setBp((cur) => (cur === b ? '' : b))
      again()
    },
    setFilters(c: string, e: string) {
      setCat(c)
      setEq(e)
      again()
    },
    clearCat() {
      setCat('')
      again()
    },
    clearEq() {
      setEq('')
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

export type Library = ReturnType<typeof createLibrary>
