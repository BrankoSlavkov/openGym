// Every change the routine editor makes, for the routine `id`, without a framework. Each one reads
// the routine as it is in the store when it runs (what the React editor's last render had seen),
// and writes through useStore's update, as before. Editing has no "save": each change persists at once.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { exOr } from '../../lib/exercises.ts'
import { uid } from '../../lib/format.ts'
import { supersetUnits, moveRoutineEntry, cleanupSg, pickedExerciseConfig } from '../../lib/history.ts'
import { supersetMeta, setSupersetMeta } from '../../lib/superset-meta.ts'
import {
  circuitOf,
  setCircuit,
  roundsPerStation,
  defaultCircuit,
  rememberRegular,
  restoreRegular,
} from '../../lib/circuit.ts'
import { supersetSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { exConfigSheet } from '../../components/sheets/shared/react-sheet-parts.ts' // B7
import type { Routine, RoutineSlot } from '../../lib/domain-types.ts'
import type { GroupMeta } from './routine-type.ts'
import { addRoutineExercise, replaceRoutineSlot, type EditSlots } from './pick-exercise.ts'
import { reorderRoutineUnit } from './reorder.ts'

/** The routine's type in Plan → routine → Routine type: regular, or the mode of its one circuit. */
export function routineTypeOf(ex: RoutineSlot[]): string {
  const units = supersetUnits(ex)
  const all = ex.length > 0 && units.length === 1 ? circuitOf(ex, units[0]) : null
  if (!all) return 'regular'
  return 'program' in all && all.program === 'runwalk' ? 'runwalk' : all.mode
}

export type RoutineEdits = ReturnType<typeof routineEdits>

export function routineEdits(id: string) {
  const live = () => useStore.getState().S.routines.find((x) => x.id === id)
  const toast = (msg: string) => useUI.getState().toast(msg)
  const editRoutine = (fn: (routine: Routine) => void) =>
    useStore.getState().update((s) => {
      const routine = s.routines.find((x) => x.id === id)
      if (routine) fn(routine)
    })
  const edit: EditSlots = (fn) =>
    useStore.getState().update((s) => {
      const ex = s.routines.find((x) => x.id === id)?.ex
      if (ex) fn(ex)
    })
  // Name, rest and how the group runs (lib/circuit.ts). A circuit's stations get one row per round,
  // so the session opens with the right number of sets to fill in.
  const saveGroup = (sg: string, meta: GroupMeta) =>
    edit((ex) => {
      setSupersetMeta(ex, sg, meta)
      setCircuit(ex, sg, meta.circuit)
      if (meta.circuit) {
        const members = ex.filter((e) => e.sg === sg)
        const n = roundsPerStation(meta.circuit, members.length)
        for (const e of members) e.sets = n
      }
      cleanupSg(ex)
    })
  const groupSheet = (ex: RoutineSlot[], unit: number[], sg: string) =>
    supersetSheet({ ...supersetMeta(ex, unit), circuit: circuitOf(ex, unit) }, (meta) => saveGroup(sg, meta), {
      single: unit.length < 2,
    })

  return {
    id,
    editRoutine,
    edit,
    /** The drop of a drag: the whole unit at `sourceIndex` moves to `targetSlot`. */
    drop: (sourceIndex: number, targetSlot: number) =>
      edit((exercises) => {
        reorderRoutineUnit(exercises, sourceIndex, targetSlot)
      }),
    // The arrows move one exercise (#377): inside its superset, out of it at the edge, and past a
    // whole neighbouring unit otherwise (lib/history.ts moveRoutineEntry). Drag moves supersets whole.
    move: (i: number, dir: number) => {
      // Guard before update so a stale/boundary activation cannot trigger persistence or cleanup.
      const r = live()
      if (!r || !moveRoutineEntry(r.ex, i, dir)) return
      edit((ex) => {
        const reordered = moveRoutineEntry(ex, i, dir)
        if (!reordered) return
        ex.splice(0, ex.length, ...reordered)
        cleanupSg(ex)
      })
    },
    toggleLink: (i: number) =>
      edit((ex) => {
        if (i < 1) return
        const cur = ex[i],
          prev = ex[i - 1]
        if (!cur || !prev) return
        if (cur.sg && prev.sg && cur.sg === prev.sg) delete cur.sg
        else {
          const gid = prev.sg || 'sg' + uid()
          prev.sg = gid
          cur.sg = gid
        }
        cleanupSg(ex)
      }),
    editSuperset: (i: number) => {
      const ex = live()?.ex
      const sg = ex?.[i]?.sg
      if (!ex || !sg) return
      const unit = supersetUnits(ex).find((u) => u.includes(i)) ?? [i]
      groupSheet(ex, unit, sg)
    },
    // Plan → routine → Routine type: the whole routine as one circuit, AMRAP, EMOM, intervals or the
    // run/walk program. Every exercise joins one group; Regular takes the clock off again.
    pickRoutineType: (v: string) => {
      const r = live()
      if (!r) return
      const routineType = routineTypeOf(r.ex)
      const units = supersetUnits(r.ex)
      if (v === routineType) return
      if (v === 'regular') {
        edit((ex) => {
          restoreRegular(ex)
          cleanupSg(ex)
        })
        return
      }
      // A run/walk program with nothing in it yet starts with a run.
      if (!r.ex.length && v === 'runwalk')
        edit((ex) => {
          ex.push({ id: '0685', ...pickedExerciseConfig('0685', undefined, useStore.getState().S) })
        })
      else if (!r.ex.length) {
        toast('Add an exercise first, then pick how it runs.')
        return
      }
      const sg = live()?.ex.find((e) => e.sg)?.sg || 'sg' + uid()
      const cfg = defaultCircuit(v)
      edit((ex) => {
        if (routineType === 'regular') rememberRegular(ex)
        for (const e of ex) e.sg = sg
      })
      saveGroup(sg, { ...supersetMeta(live()?.ex, units[0] || [0]), circuit: cfg })
      // Straight to its numbers, which is what anyone picking a type wants to set next.
      const ex2 = live()?.ex
      if (!ex2) return
      groupSheet(
        ex2,
        ex2.map((_, k) => k),
        sg,
      )
    },
    // Replace (#110): pick-exercise.ts replaceRoutineSlot.
    replace: (i: number) => {
      const r = live()
      if (r) replaceRoutineSlot(r, id, i, edit, toast)
    },
    addExercise: () => {
      const r = live()
      if (r) addRoutineExercise(r, edit, toast)
    },
  }
}

/**
 * The slot's settings sheet: Save keeps its superset (name, rest, circuit) and takes the rest from
 * the sheet; Remove takes it out with an Undo; Replace opens the picker.
 */
export function openSlotConfig(edits: RoutineEdits, r: Routine, i: number, remove: () => void) {
  const e = r.ex[i]
  if (!e) return
  exConfigSheet(
    exOr(e.id),
    e,
    (cfg: Partial<RoutineSlot>) =>
      edits.edit((x) => {
        const cur = x[i]
        if (!cur) return
        x[i] = {
          id: cur.id,
          sg: cur.sg,
          ...(cur.sg
            ? {
                sgName: cur.sgName,
                sgRest: cur.sgRest,
                ...(cur.sgCircuit ? { sgCircuit: cur.sgCircuit } : {}),
              }
            : {}),
          ...cfg,
        }
        cleanupSg(x)
      }),
    remove,
    r,
    null,
    () => edits.replace(i),
    undefined,
    { backups: true },
  )
}
