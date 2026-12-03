import type { SetRow } from '../../lib/domain-types.ts'
import { useStore } from '../../store/useStore.ts'
import { exOr } from '../../lib/exercises.ts'
import { exConfigSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { buildPlannedEntry, plannedConfigOf, builtOutOfProgression } from '../../lib/session-start.ts'
import { sessionHistory } from '../../lib/backfill.ts'
import { isWarmupRow } from '../../lib/workout-model.ts'
import type { Update } from './store-types.ts'

// An exercise's settings sheet from inside the running workout (its ⋯ → Exercise settings).
export function progressionSettings(update: Update) {
  const openProgressionSettings = (idx: number) => {
    const state = useStore.getState().S
    const entry = state.active?.entries?.[idx]
    if (!state.active || !entry?.id) return
    const activeId = state.active.id
    const entryId = entry.id
    const entryCount = state.active.entries.length
    // A combined session's entries each carry a `rid`; progression settings read from that
    // entry's own routine, not a session-wide one.
    const routine = state.routines.find((r) => r.id === entry.rid)
    // The sheet opens at the plan's sets and reps rather than today's prescription (see
    // plannedConfigOf), so saving it unchanged rebuilds the rows the entry already has.
    const opened = plannedConfigOf(entry)
    exConfigSheet(
      exOr(entryId),
      opened,
      (cfg) => {
        // Store updates clone the state tree. If this exact object is no longer at the captured
        // index, the list changed while the sheet was open; an id check alone cannot distinguish
        // duplicate occurrences of the same exercise, so fail closed before cloning again.
        // Every store write clones the tree (the bar-weight stepper inside this very sheet does
        // one), so object identity is useless here. Same workout, same list length and the same
        // exercise at the captured index is what "nothing shifted" means.
        const current = useStore.getState().S
        if (
          current.active?.id !== activeId ||
          current.active?.entries?.length !== entryCount ||
          current.active?.entries?.[idx]?.id !== entryId
        )
          return
        update((s) => {
          const activeEntry = s.active?.id === activeId ? s.active?.entries?.[idx] : null
          // The sheet may outlive its workout or entry. Never apply its result to whatever later
          // happens to occupy the same index.
          if (!activeEntry || activeEntry.id !== entryId) return
          const rows = activeEntry.sets ?? []
          const full = { ...cfg, id: entryId }
          // The weight the sheet showed is today's. Left as it was, it is not an edit of the plan's:
          // stamped as the plan, a later edit of the reps would restart from today's load as though
          // it had been typed in (nextPrescription), so the plan keeps its own.
          if ((cfg.weight || 0) === (opened.weight || 0) && activeEntry.planned?.weight != null)
            full.weight = activeEntry.planned.weight
          const activeRoutine = s.routines.find((r) => r.id === activeEntry.rid)
          // A config without a set count keeps the rows the session already has.
          if (!((full.sets ?? 0) > 0)) full.sets = rows.filter((x) => !isWarmupRow(x)).length || 1
          // The sheet edits sets, reps, weight and warm-ups as well as the rule — so the rows are
          // rebuilt from the new config exactly the way the session start builds them (same reps
          // source, same prescription, same stamped target, and in a workout logged into the past the
          // same history from before its day), and only what you already logged is
          // kept in place (done warm-ups first, then done work sets, then the fresh remainder).
          // Without a prescription only in a routine kept out of progression: an exercise kept out
          // by hand keeps its prescription, so its Undo leaves the numbers it should count at.
          // A freestyle exercise (no routine) follows only a rule picked on it: without one it is
          // rebuilt at the numbers the sheet was saved with, never at a linear step nobody picked (#910).
          const built = buildPlannedEntry(sessionHistory(s), full, activeRoutine, {
            noProg: (!activeRoutine && !full.prog) || builtOutOfProgression(activeEntry, activeRoutine),
          })
          const fresh = built.sets
          // A per-side set with one side ticked is logged work too, not a row to rebuild.
          const logged = (x: SetRow) => x.done || x.sides?.L?.done || x.sides?.R?.done
          const doneWarm = rows.filter((x) => logged(x) && isWarmupRow(x))
          const doneWork = rows.filter((x) => logged(x) && !isWarmupRow(x))
          const freshWarm = fresh.filter(isWarmupRow)
          const freshWork = fresh.filter((x) => !isWarmupRow(x))
          activeEntry.target = built.target
          activeEntry.plan = built.plan
          activeEntry.planned = built.planned
          if (built.carried) activeEntry.carried = true
          else delete activeEntry.carried
          activeEntry.sets = [
            ...doneWarm,
            ...freshWarm.slice(doneWarm.length),
            ...doneWork,
            ...freshWork.slice(doneWork.length),
          ]
        })
      },
      null,
      routine,
      null,
      null,
      undefined,
      { freestyle: routine ? false : 'edit' },
    )
  }
  return openProgressionSettings
}
