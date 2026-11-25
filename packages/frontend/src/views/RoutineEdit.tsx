import { useNavigate, useParams } from '../router/hooks.tsx'
import { useEffect } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exOr } from '../lib/exercises.ts'
import { activeProfile, exAvailable } from '../lib/equipment.ts'
import { uid } from '../lib/format.ts'
import { supersetUnits, moveRoutineEntry, cleanupSg, pickedExerciseConfig } from '../lib/history.ts'
import { supersetSheet } from '../sheets.tsx'
import { supersetMeta, setSupersetMeta } from '../lib/superset-meta.ts'
import {
  circuitOf,
  setCircuit,
  roundsPerStation,
  defaultCircuit,
  rememberRegular,
  restoreRegular,
} from '../lib/circuit.ts'
import Icon from '../components/Icon.tsx'
import { Button } from '../components/ui.tsx'
import { workoutControls } from '../lib/workout-controls.ts'
import type { Routine, RoutineSlot } from '../lib/domain-types.ts'
import { reorderRoutineUnit } from './routine-edit/reorder.ts'
import useRoutineReorder from './routine-edit/useRoutineReorder.ts'
import { removeRoutineExercise } from './routine-edit/remove-exercise.ts'
import type { GroupMeta } from './routine-edit/routine-type.ts'
import { addRoutineExercise, replaceRoutineSlot } from './routine-edit/pick-exercise.ts'
import RoutineHeader from './routine-edit/RoutineHeader.tsx'
import RoutineSettings from './routine-edit/RoutineSettings.tsx'
import RoutineExerciseRow from './routine-edit/RoutineExerciseRow.tsx'
import RoutineCoverage from './routine-edit/RoutineCoverage.tsx'
import RoutineActions from './routine-edit/RoutineActions.tsx'

// The pieces live in ./routine-edit/, one per file. These names are re-exported for the tests
// and other views that import them from here.
export { ROUTINE_LONG_PRESS_MS, ROUTINE_DRAG_SLOP, reorderRoutineUnit } from './routine-edit/reorder.ts'
export { removeRoutineExercise }

export default function RoutineEdit() {
  const nav = useNavigate()
  // No id finds no routine, which sends you back to Plan like an unknown one.
  const { id = '' } = useParams()
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  const r = S.routines.find((x) => x.id === id)
  useEffect(() => {
    if (!r) nav('/plan')
  }, [!!r])
  // Editing here has no explicit "save" — every field change persists immediately. A single
  // auto-backup on the way out (not per keystroke) covers the whole editing session, deletion
  // included: this still unmounts after the delete button navigates away.
  const editRoutine = (fn: (routine: Routine) => void) =>
    update((s) => {
      const routine = s.routines.find((x) => x.id === id)
      if (routine) fn(routine)
    })
  const edit = (fn: (ex: RoutineSlot[]) => void) =>
    update((s) => {
      const ex = s.routines.find((x) => x.id === id)?.ex
      if (ex) fn(ex)
    })
  const reorder = useRoutineReorder(r, r?.ex || [], (sourceIndex, targetSlot) => {
    edit((exercises) => {
      reorderRoutineUnit(exercises, sourceIndex, targetSlot)
    })
  })
  if (!r) return null
  // The arrows move one exercise (#377): inside its superset, out of it at the edge, and past a
  // whole neighbouring unit otherwise (lib/history.js moveRoutineEntry). Drag moves supersets whole.
  const move = (i: number, dir: number) => {
    // Guard before update so a stale/boundary activation cannot trigger persistence or cleanup.
    if (!moveRoutineEntry(r.ex, i, dir)) return
    edit((ex) => {
      const reordered = moveRoutineEntry(ex, i, dir)
      if (!reordered) return
      ex.splice(0, ex.length, ...reordered)
      cleanupSg(ex)
    })
  }
  // Replace (#110): routine-edit/pick-exercise.ts replaceRoutineSlot.
  const replace = (i: number) => replaceRoutineSlot(r, id, i, edit, toast)
  const toggleLink = (i: number) =>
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
    })

  const addExercise = () => addRoutineExercise(r, edit, toast)

  const units = supersetUnits(r.ex)
  // A group is a superset of two or more, or a circuit of any size (a one-exercise EMOM).
  const grouped = (u: number[]) => u.length > 1 || !!circuitOf(r.ex, u)
  const unitFirst = new Set(units.filter(grouped).map((u) => u[0]))
  // Each superset gets a letter and each member its place in the round (A1, A2, B1…), so the
  // order you do them in reads off the list (#293).
  const ssPos = new Map<number, string>()
  units
    .filter(grouped)
    .forEach((u, k) => u.forEach((idx, n) => ssPos.set(idx, String.fromCharCode(65 + (k % 26)) + (n + 1))))
  const unitOf = new Map(units.flatMap((u) => u.map((idx): [number, number[]] => [idx, u])))
  // Name, rest and how the group runs (lib/circuit.js). A circuit's stations get one row per round,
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
  const editSuperset = (i: number) => {
    const sg = r.ex[i]?.sg
    if (!sg) return
    const u = unitOf.get(i) ?? [i]
    supersetSheet({ ...supersetMeta(r.ex, u), circuit: circuitOf(r.ex, u) }, (meta: GroupMeta) => saveGroup(sg, meta), {
      single: u.length < 2,
    })
  }
  // Plan → routine → Routine type: the whole routine as one circuit, AMRAP, EMOM, intervals or the
  // run/walk program. Every exercise joins one group; Regular takes the clock off again.
  const allCircuit = r.ex.length > 0 && units.length === 1 ? circuitOf(r.ex, units[0]) : null
  const routineType = allCircuit
    ? 'program' in allCircuit && allCircuit.program === 'runwalk'
      ? 'runwalk'
      : allCircuit.mode
    : 'regular'
  const pickRoutineType = (v: string) => {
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
    const sg =
      useStore
        .getState()
        .S.routines.find((x) => x.id === id)
        ?.ex.find((e) => e.sg)?.sg || 'sg' + uid()
    const cfg = defaultCircuit(v)
    edit((ex) => {
      if (routineType === 'regular') rememberRegular(ex)
      for (const e of ex) e.sg = sg
    })
    saveGroup(sg, {
      ...supersetMeta(useStore.getState().S.routines.find((x) => x.id === id)?.ex, units[0] || [0]),
      circuit: cfg,
    })
    // Straight to its numbers, which is what anyone picking a type wants to set next.
    const ex2 = useStore.getState().S.routines.find((x) => x.id === id)?.ex
    if (!ex2) return
    supersetSheet(
      {
        ...supersetMeta(
          ex2,
          ex2.map((_, k) => k),
        ),
        circuit: circuitOf(
          ex2,
          ex2.map((_, k) => k),
        ),
      },
      (meta: GroupMeta) => saveGroup(sg, meta),
      { single: ex2.length < 2 },
    )
  }
  const inSS = new Set(units.filter(grouped).flat())
  const profile = activeProfile(S)
  const missingCount = profile ? r.ex.filter((e) => !exAvailable(S, exOr(e.id))).length : 0
  const swipe = workoutControls(S).swipeSets

  return (
    <div className="narrow">
      <RoutineHeader r={r} id={id} editRoutine={editRoutine} />

      <RoutineSettings
        r={r}
        S={S}
        routineType={routineType}
        pickRoutineType={pickRoutineType}
        editRoutine={editRoutine}
      />

      {missingCount > 0 && (
        <div className="card" style={{ marginBottom: 16, borderColor: 'var(--orange)' }}>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Icon name="warning" style={{ color: 'var(--orange)' }} />
            <div className="small">
              {`${missingCount} of ${r.ex.length} exercises need equipment outside "${profile?.name}"`}
            </div>
          </div>
        </div>
      )}

      {/* "Add exercise" heads the list (v1.3.11): with it under the last exercise, a long routine
        had to be scrolled to the bottom before anything could be added. */}
      <div className="row between plan-sec-h routine-ex-h">
        <h4 className="sec">Exercises</h4>
        <Button size="sm" variant="tinted" icon="plus" data-tour="routine-add" onClick={addExercise}>
          Add exercise
        </Button>
      </div>
      {r.ex.length ? (
        <div
          ref={reorder.listRef}
          onClickCapture={reorder.onClickCapture}
          className={'list routine-list' + (reorder.drag ? ' is-reordering' : '')}
        >
          {r.ex.map((e, i) => (
            <RoutineExerciseRow
              key={i}
              r={r}
              e={e}
              i={i}
              id={id}
              S={S}
              profile={!!profile}
              inSS={inSS}
              ssPos={ssPos}
              unitFirst={unitFirst.has(i)}
              unit={unitOf.get(i)}
              drag={reorder.drag}
              swipe={swipe}
              lifted={reorder.lifted}
              edit={edit}
              replace={replace}
              toggleLink={toggleLink}
              move={move}
              editSuperset={editSuperset}
            />
          ))}
          {reorder.drag && (
            <div
              className="routine-drop-indicator"
              data-testid="routine-drop-indicator"
              aria-hidden="true"
              style={{ top: `${reorder.drag.indicatorTop}px` }}
            />
          )}
        </div>
      ) : (
        <div className="empty">
          <div className="ico">
            <Icon name="dumbbell" />
          </div>
          No exercises yet. Add your first one!
        </div>
      )}

      {/* Coverage of the routine as planned, so a gap shows up while you're building it
        rather than after a month of training around it. */}
      {r.ex.length > 0 && <RoutineCoverage r={r} S={S} />}

      <div className="small dim row" style={{ margin: '10px 2px', gap: 5 }}>
        <Icon name="link" style={{ fontSize: 'var(--fs-footnote)' }} />
        Tap the link button on an exercise to superset it with the one above. You’ll do them back-to-back.
      </div>
      <RoutineActions r={r} id={id} />
    </div>
  )
}
