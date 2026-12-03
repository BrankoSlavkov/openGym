import type { AppState, SetRow } from '../../lib/domain-types.ts'
import type { LiveEntry, Side } from '../workout-block-types.ts'
import { useStore } from '../../store/useStore.ts'
import { dropGrid } from '../../lib/plates.ts'
import { cascadeWeight, makeWarmupAt, makeWorkAt, setSpanAt } from '../../lib/history.ts'
import { REST_MAX } from '../../lib/duration.ts'
import {
  isFailureSet,
  toggleFailure,
  isClusterSet,
  dropsOf,
  clustersOf,
  addDrop,
  addCluster,
  removeDropAt,
  removeClusterAt,
  setDropAt,
  setClusterAt,
  nextDropWeight,
  nextBurstReps,
  isSideSet,
  setSideField,
  addSideDrop,
  removeSideDropAt,
  setSideDropAt,
  addSideCluster,
  removeSideClusterAt,
  setSideClusterAt,
  WEIGHT_ORIGIN_MANUAL,
  markWarmupEdited,
} from '../../lib/workout-model.ts'
import { viewEntry, inEntryUnit } from '../../lib/ex-unit.ts'
import { normalizeTempo } from '../../lib/tempo.ts'
import { rerampOpen } from '../../lib/reramp-open.ts'
import type { Update } from './store-types.ts'

// The edits one exercise block makes to its own rows (ExerciseBlock.solid.tsx): a set's phase, failure,
// rest and tempo, its drops and bursts, and one side of a per-side row.
export function blockEdits({
  entryIdx,
  entry,
  S,
  update,
}: {
  entryIdx: number
  entry: LiveEntry
  S: AppState
  update: Update
}) {
  // Drops/bursts mutate the row in place — same card, not a new set with its own long rest.
  // A planned exercise (see the exercise's "Intensifier" config) arrives with these already
  // filled in by applyIntensifierPlan; these only add/edit/remove entries live from here on.
  const mutSet = (i: number, fn: (row: SetRow) => SetRow) =>
    update(
      (s) =>
        inEntryUnit(s, entryIdx, (e) => {
          const row = e?.sets?.[i]
          if (e?.sets && row) e.sets[i] = fn(row)
        }),
      true,
    )
  // A row as it is now in the store (not the render's copy), in the exercise's unit.
  const liveRow = (i: number) => {
    const st = useStore.getState().S
    return viewEntry(st, st.active?.entries[entryIdx])?.sets?.[i]
  }
  // Warm-up or work is the row's phase; switching it moves the row to the edge of the warm-ups.
  const setPhaseAt = (i: number, warm: boolean) =>
    update((s) => {
      const e = s.active?.entries[entryIdx]
      if (!e?.sets) return
      e.sets = warm ? makeWarmupAt(e.sets, i) : makeWorkAt(e.sets, i)
    }, true)
  const toggleFailureAt = (i: number) =>
    update((s) => {
      const sets = s.active?.entries[entryIdx]?.sets
      if (!sets) return
      const [start, count] = setSpanAt(sets, i)
      const on = !isFailureSet(sets[i])
      for (let j = start; j < start + count; j++) {
        const row = sets[j]
        if (row && isFailureSet(row) !== on) sets[j] = toggleFailure(row)
      }
    }, true)
  // One set's own rest for this session (#609): null takes it away, 0 is "No timer". It sits on
  // the set's first row, the one the rest flow reads (ownSetRest). The wheel may outlive the
  // set it was opened for, so a Done after the rows moved or the workout changed does nothing.
  const setRestAt = (i: number, sec: number | null) => {
    const at = useStore.getState().S.active
    const ref = { id: at?.id, entryId: at?.entries?.[entryIdx]?.id, rows: at?.entries?.[entryIdx]?.sets?.length }
    return () =>
      update((s) => {
        const e = s.active?.entries?.[entryIdx]
        if (!e?.sets || s.active?.id !== ref.id || e.id !== ref.entryId || e.sets.length !== ref.rows) return
        const row = e.sets[setSpanAt(e.sets, i)[0]]
        if (!row) return
        if (sec == null) delete row.restSec
        else row.restSec = Math.max(0, Math.min(REST_MAX, Math.round(sec)))
      }, true)
  }
  // One set's own tempo for this session (#572): null goes back to the exercise's. On the set's
  // first row, like its rest, with the same guard against a sheet that outlived its rows.
  const setTempoAt = (i: number, tempo: string | null) => {
    const at = useStore.getState().S.active
    const ref = { id: at?.id, entryId: at?.entries?.[entryIdx]?.id, rows: at?.entries?.[entryIdx]?.sets?.length }
    update((s) => {
      const e = s.active?.entries?.[entryIdx]
      if (!e?.sets || s.active?.id !== ref.id || e.id !== ref.entryId || e.sets.length !== ref.rows) return
      const row = e.sets[setSpanAt(e.sets, i)[0]]
      if (!row) return
      const v = normalizeTempo(tempo)
      if (!v || v === normalizeTempo(e.target?.tempo)) delete row.tempo
      else row.tempo = v
    }, true)
  }
  const addDropRow = (i: number) =>
    mutSet(i, (row) => {
      // A unilateral set drops per side (issue #60): addSideDrop seeds each side from its own weight.
      if (isSideSet(row)) {
        const pct = entry.target?.intensifier?.type === 'dropset' ? entry.target.intensifier.pct : undefined
        return addSideDrop(row, pct, dropGrid(S, { ...entry.target, id: entry.id }))
      }
      const drops = dropsOf(row)
      const base = drops.at(-1)?.w ?? (row.w || 0)
      const pct = entry.target?.intensifier?.type === 'dropset' ? entry.target.intensifier.pct : undefined
      // On a weight you can load: the plates you own, else the exercise's step (lib/plates.js).
      return addDrop(row, { w: nextDropWeight(base, pct, dropGrid(S, { ...entry.target, id: entry.id })), r: row.r })
    })
  // A rest-pause row's own reps are always the total across every burst (see
  // applyIntensifierPlan/history.js) — clusters are the breakdown of that total, not extra on
  // top of it — so adding, removing or editing one keeps `r` in step by the same delta.
  const addBurstRow = (i: number) =>
    mutSet(i, (row) => {
      const it = entry.target?.intensifier
      const restSec = it?.type === 'restpause' || it?.type === 'cluster' ? it.restSec : S.restPauseSec || 15
      if (isSideSet(row)) return addSideCluster(row, restSec) // per side, each keeps its own r in step
      const clusters = clustersOf(row)
      const base = clusters.at(-1)?.r ?? (row.r || 0)
      // One more mini-set of a cluster set is another chunk of the same size; a burst halves.
      const added = isClusterSet(row)
        ? (it?.type === 'cluster' ? it.size : undefined) || base || 1
        : nextBurstReps(base)
      return { ...addCluster(row, { r: added, restSec }), r: (row.r || 0) + added }
    })
  // Per-side weight/reps/effort edits (issue #60): patch one side of a unilateral row, keeping
  // the row's aggregate (r/w/done/effort) in step via the model helper so every other reader
  // stays right. The done tick goes through onToggleSide → toggle() instead, so ticking a side
  // still fires the rest timer / auto-advance / workout-complete flow.
  const setSide = (i: number, side: Side, field: string, v: number | null) => {
    if (field !== 'w') return mutSet(i, (row) => markWarmupEdited(setSideField(row, side, field, v), field))
    update(
      (s) =>
        inEntryUnit(s, entryIdx, (e) => {
          if (!e?.sets) return
          const row = setSideField(e.sets[i], side, field, v)
          if (row.sides) row.sides[side].weightOrigin = WEIGHT_ORIGIN_MANUAL
          e.sets[i] = markWarmupEdited(row, field)
          e.sets = cascadeWeight(e.sets, i, v, side, e.target?.backoffStep)
          rerampOpen(s, e, i)
        }),
      true,
    )
  }
  // Drop/burst edits accept an optional `side` ('L'|'R'): present for a per-side row (edits that
  // one limb's drop/burst), absent for a straight row (edits the row's own).
  const removeDrop = (i: number, di: number) =>
    mutSet(i, (row) => (isSideSet(row) ? removeSideDropAt(row, di) : removeDropAt(row, di)))
  const removeCluster = (i: number, ci: number) =>
    mutSet(i, (row) => {
      if (isSideSet(row)) return removeSideClusterAt(row, ci)
      const removed = clustersOf(row)[ci]?.r || 0
      return { ...removeClusterAt(row, ci), r: Math.max(0, (row.r || 0) - removed) }
    })
  const setDropField = (i: number, di: number, field: 'w' | 'r', v: number, side?: Side) =>
    mutSet(i, (row) =>
      isSideSet(row) ? setSideDropAt(row, side ?? '', di, { [field]: v }) : setDropAt(row, di, { [field]: v }),
    )
  const setClusterField = (i: number, ci: number, v: number, side?: Side) =>
    mutSet(i, (row) => {
      if (isSideSet(row)) return setSideClusterAt(row, side ?? '', ci, v)
      const delta = (Number(v) || 0) - (clustersOf(row)[ci]?.r || 0)
      return { ...setClusterAt(row, ci, { r: v }), r: Math.max(0, (row.r || 0) + delta) }
    })
  return {
    mutSet,
    liveRow,
    setPhaseAt,
    toggleFailureAt,
    setRestAt,
    setTempoAt,
    addDropRow,
    addBurstRow,
    setSide,
    removeDrop,
    removeCluster,
    setDropField,
    setClusterField,
  }
}
