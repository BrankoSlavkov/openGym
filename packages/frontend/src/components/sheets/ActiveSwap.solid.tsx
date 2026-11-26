/** @jsxImportSource @solidjs/web */
// Swapping an exercise of the workout in progress (Solid side, migration-plan.md B6; was ActiveSwap.tsx).
import { useUI } from '../../store/useUI.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { pickedExerciseConfig, type SlotCfg } from '../../lib/history.ts'
import { backupSlotConfig } from '../../lib/routine-backups.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import Button from '../Button.solid.tsx'
import { swapActiveExercise } from '../../lib/active-exercise-swap.ts'
import { buildSessionEntry, plannedConfigOf } from '../../lib/session-start.ts'
import type { Exercise } from '../../lib/domain-types.ts'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { exercisePicker } from './ExercisePicker.solid.tsx'
import { exConfigSheet } from './shared/react-sheet-parts.ts'
import { S, ui, updateGet } from './shared/store.ts'

/** Start a safe swap for one exact active-workout occurrence. */
// `opts.askCoach`: offered at the top of the picker when the Coach can answer (#1003).
export function swapActiveWorkoutExercise(index: number, { askCoach }: { askCoach?: (() => void) | null } = {}) {
  const active = S().active
  const entry = active?.entries?.[index]
  if (!entry) return

  // The "+" on a picker row commits with the default config, exactly as it does in the add
  // flows; tapping the row still opens the config sheet first.
  // Worded for the session, not the routine: a swap changes today's workout only.
  // One of the slot's planned backups opens at its plan (its own, #978, else the slot's), the way
  // the ⋯ menu's one-tap swap does; anything else at its defaults.
  const asBackup = (ex: Exercise): SlotCfg | null => {
    const cur = S().active?.entries?.[index]
    return cur && (cur.target?.subs || []).includes(ex.id)
      ? backupSlotConfig({ ...plannedConfigOf(cur), id: cur.id }, ex.id, S(), cur.rid, (id) => !!EXIDX[id])
      : null
  }
  const picker = exercisePicker(
    (ex, quick) =>
      quick
        ? swapTo(ex, asBackup(ex) || pickedExerciseConfig(ex.id, undefined, S()))
        : exConfigSheet(ex, null, (cfg) => swapTo(ex, cfg), null, null, asBackup(ex), null, 'Use in this workout', {
            freestyle: (S().routines || []).some((r) => r.id === entry.rid) ? false : 'add',
          }),
    {
      title: 'Swap exercise',
      like: entry.id,
      backups: entry.target?.subs,
      askCoach,
    },
  )
  function swapTo(ex: Exercise, cfg: SlotCfg) {
    // The picker is a chooser here, not a stack you keep adding from: one swap, then back to
    // the workout. (The add flow deliberately leaves it open.)
    picker.close()
    commitActiveSwap(index, ex, cfg)
  }
}

/**
 * One tap from the exercise's ⋯ menu (#649): a planned backup takes the slot with the slot's own
 * plan, and the exercise it replaces becomes its first backup (backupSlotConfig).
 */
export function swapActiveWorkoutToBackup(index: number, backupId: string) {
  const st = S()
  const current = st.active?.entries?.[index]
  const ex = EXIDX[backupId]
  if (!current || !ex || backupId === current.id) return
  const cfg = backupSlotConfig(
    { ...plannedConfigOf(current), id: current.id },
    backupId,
    st,
    current.rid,
    (id) => !!EXIDX[id],
  )
  commitActiveSwap(index, ex, cfg)
}

function commitActiveSwap(index: number, ex: Exercise, cfg: SlotCfg) {
  const st = S()
  const current = st.active?.entries?.[index]
  if (!current) return
  // A swap is an in-place substitution — routine identity is unchanged, so the replacement
  // keeps the slot's own `rid` and reads its prescription from that routine (not a
  // session-wide one). A slot with no `rid` is freestyle.
  const slotRoutine = current.rid ? st.routines.find((r) => r.id === current.rid) : null
  // Same rows the add flow builds (buildSessionEntry).
  const built = buildSessionEntry(st, ex.id, cfg, slotRoutine, current)
  const replacement = {
    id: ex.id,
    ...built,
    ...(current.rid ? { rid: current.rid } : {}),
    // A slot kept out of progression stays out once swapped. Replaced in place the entry keeps
    // it anyway; inserted beside logged sets, the replacement would otherwise count as a
    // regular session of the new exercise. Only a deload or rehab slot is built without a
    // prescription (above): one kept out by hand keeps the marker and its Undo on the card,
    // and an Undo must leave numbers that are right to count.
    ...(current.noProg === true ? { noProg: true } : {}),
  }

  const apply = (options?: Parameters<typeof swapActiveExercise>[3]) => {
    // A timed callback closes over entry/set indexes. Invalidate it before the selected
    // occurrence can be replaced or a new entry shifts those indexes.
    ui().stopWork()
    const swapped = updateGet((state) => swapActiveExercise(state.active, index, replacement, options), true)
    // The rest keeps running through a swap (Discord, tharun_01: the countdown and Skip went
    // away until the next set). Only its pointer follows the entries: an insert shifts the
    // ones after it, and a rest whose own set was just replaced in place no longer has that row.
    const rest = ui().timer
    if (swapped && rest && rest.forIdx != null) {
      if (swapped.inserted && rest.forIdx >= swapped.index)
        useUI.setState({ timer: { ...rest, forIdx: rest.forIdx + 1 } })
      else if (!swapped.inserted && rest.forIdx === swapped.index && rest.forSet != null) {
        const { forSet: _forSet, ...kept } = rest
        useUI.setState({ timer: kept })
      }
    }
  }
  const logged = (current.sets || []).some((set) => set.done === true)
  if (!logged) {
    apply()
    return
  }

  if (current.sg) {
    swapGroupSheet((groupDisposition) => apply({ loggedConfirmed: true, groupDisposition }))
    return
  }

  confirmSheet({
    title: 'Swap exercise?',
    message: 'Logged sets stay with the original exercise. The replacement will be inserted afterward.',
    confirmText: 'Continue',
    onConfirm: () => apply({ loggedConfirmed: true }),
  })
}

/** A logged superset member being swapped: the replacement stays in the group or goes after it. */
export function swapGroupSheet(choose: (disposition: 'keep' | 'detach') => void) {
  openSolidSheet((close) => (
    <>
      <h3>Swap exercise?</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Logged sets stay with the original exercise. Choose where the replacement belongs.
      </div>
      <Button
        variant="primary"
        onClick={() => {
          close()
          choose('keep')
        }}
      >
        Keep replacement in this group
      </Button>
      <div style={{ height: '8px' }} />
      <Button
        variant="ghost"
        onClick={() => {
          close()
          choose('detach')
        }}
      >
        Insert after this group
      </Button>
    </>
  ))
}
