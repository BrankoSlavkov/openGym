import type { ActiveEntry, ActiveSession } from '../../lib/domain-types.ts'
import type { BlockCallbacks } from '../workout-block-types.ts'
import { useUI } from '../../store/useUI.ts'
import { barFloor } from '../../lib/history.ts'
import { fmtRest } from '../../lib/duration.ts'
import { confirmSheet } from '../../components/sheets/ConfirmSheet.solid.tsx'
import {
  routineChangesFromEntry,
  updateRoutineFromEntry,
  routineSlotIndex,
  ownWarmupsChange,
  keepOwnWarmups,
} from '../../lib/routines.ts'
import { ownRowsLine } from '../../lib/warmup-ramp.ts'
import { sessionNoProg, setSessionNoProg, setEntryNoProg } from '../../lib/session-noprog.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import type { Update, ProfileState } from './store-types.ts'

export function routineActions({
  A,
  S,
  update,
  editing,
}: {
  A: ActiveSession
  S: ProfileState
  update: Update
  editing: boolean
}) {
  // "Don't count for progression" from an exercise's ⋯ menu (Discord, asierlama: an injury day).
  // It stamps the entry's `noProg`, the flag a deload routine freezes onto its entries: the saved
  // workout keeps it (finish-workout.ts), and the next prescription and "last time" read past
  // this entry (history.ts entryExcluded). This exercise, this session; the routine is untouched.
  // Unlike a deload's, its rows keep the prescription through any rebuild (builtOutOfProgression),
  // so switching it off again leaves the numbers this session should count at. Counting one
  // exercise again also ends "the whole workout" from the header ⋮ (lib/session-noprog.js).
  const setNoProg = (idx: number, on: boolean) => update((s) => setEntryNoProg(s.active, idx, on))
  // A deload or rehab routine keeps its own exercises out (RoutineEdit). That is the routine's
  // setting, so its entries get the marker but no switch.
  const routineKeepsOut = (e: ActiveEntry | null | undefined) =>
    !!e?.rid && S.routines.some((r) => r.id === e.rid && r.excludeFromProgression === true)
  // The same for the whole session from the header ⋮ (Discord, asierlama: "exclude the current
  // workout" on an injury day): every exercise gets the marker, and one added later joins them.
  // Absent when a deload or rehab routine already keeps every exercise out, since nothing is left
  // for the switch to change. Off counts them all again, apart from those.
  const noProgSwitchable = !A.entries.length || A.entries.some((e) => !routineKeepsOut(e))
  const toggleSessionNoProg = () => update((s) => setSessionNoProg(s.active, !sessionNoProg(s.active), routineKeepsOut))
  // Warm-ups added in the session, and the rest or note edited on the exercise's settings sheet
  // from inside it, belong to this session only: the routine is the plan, and finishing never
  // edits it (lib/session-routines.js). This is the explicit way to keep them — an item in the
  // exercise's ⋯ menu, there only while the routine's slot says something else than the session
  // did. Sets, reps and weight are not part of it (routineChangesFromEntry).
  const restWord = (v: unknown) =>
    Number(v) > 0 ? fmtRest(Number(v)) : Number(v) < 0 ? 'No timer' : `Default (${fmtRest(S.restSec)})`
  const routineUpdateFor = (idx: number): BlockCallbacks['routineUpdate'] => {
    const entry = A.entries[idx]
    const routine = !editing && entry?.rid ? S.routines.find((r) => r.id === entry.rid) : null
    const found = routine && entry ? routineChangesFromEntry(routine, A.entries, idx, barFloor(S, entry.id)) : null
    if (!found || !routine || !entry) return null
    const activeId = A.id
    const entryId = entry.id
    return {
      // A rest reads as the wheel shows it: "3:00", and 0 (no rest of its own) as the default.
      sub: found.changes
        .map((c) =>
          c.key === 'note'
            ? 'Note'
            : c.key === 'warmupRows'
              ? 'Warm-ups' + ' → ' + ownRowsLine(c.to, 'Bar')
              : c.key === 'warmupSets'
                ? 'Warm-up sets' + ' ' + c.from + ' → ' + c.to
                : 'Rest' + ' ' + restWord(c.from) + ' → ' + restWord(c.to),
        )
        .join(' · '),
      run: () =>
        confirmSheet({
          title: `Update “${routine.name}”?`,
          message:
            'Copy this exercise’s warm-up sets, and the rest and note from its Exercise settings, into the routine. A note added for today stays with this workout. Your workout history is kept.',
          confirmText: 'Update routine',
          onConfirm: () => {
            let applied: unknown = null
            update((s) => {
              // The sheet can outlive the workout, or the exercise at this index: fail closed.
              const target = s.routines.find((r) => r.id === routine.id)
              if (!target || !s.active || s.active.id !== activeId || s.active.entries?.[idx]?.id !== entryId) return
              applied = updateRoutineFromEntry(target, s.active.entries, idx, barFloor(s, entryId ?? ''))
            })
            if (applied) useUI.getState().toast('Routine updated')
          },
        }),
    }
  }

  // "Keep these warm-ups" (#525): the rows on screen become the routine slot's own block, as a
  // share of today's first work weight. Only on a planned exercise with warm-ups to keep.
  const keepWarmupsFor = (idx: number) => {
    const entry = A.entries[idx]
    const routine = !editing && entry?.rid ? S.routines.find((r) => r.id === entry.rid) : null
    if (!routine || !entry || !(entry.sets || []).some(isWarmupRow)) return null
    const at = routineSlotIndex(routine, A.entries, idx)
    if (at < 0) return null
    const rows = ownWarmupsChange(routine.ex[at], entry, barFloor(S, entry.id ?? ''), { force: true })
    if (!rows) return null
    const activeId = A.id,
      entryId = entry.id
    return () => {
      let kept = false
      update((s) => {
        const target = s.routines.find((r) => r.id === routine.id)
        if (!target || !s.active || s.active.id !== activeId || s.active.entries?.[idx]?.id !== entryId) return
        const slot = target.ex[routineSlotIndex(target, s.active.entries, idx)]
        if (!slot) return
        keepOwnWarmups(slot, rows)
        kept = true
      })
      if (kept) useUI.getState().toast('Kept. Same warm-ups next time, scaled to your work weight.')
    }
  }
  return { setNoProg, routineKeepsOut, noProgSwitchable, toggleSessionNoProg, routineUpdateFor, keepWarmupsFor }
}
