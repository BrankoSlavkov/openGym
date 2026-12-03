// What the full layouts show between an exercise's name and its sets, worked out for the React part
// (ExerciseInfo.tsx) and the Solid one (ExerciseInfo.solid.tsx): tags, notes and the progression line.
import { betterWeight } from '../../lib/exercises.ts'
import { bestWeightFor, effortOf, pinnedNoteFor, exNoteFor } from '../../lib/history.ts'
import { exerciseNameText, fmtNum } from '../../lib/format.ts'
import { rpeAs } from '../../lib/programmes.ts'
import { splitLabel } from '../../lib/gym-split.ts'
import { isWarmupRow, isSideSet } from '../../lib/workout-model.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { gymNoteFor } from '../../lib/journal.ts'
import { tempoOf, guideReps } from '../../lib/tempo.ts'
import type { TempoGuideOptions } from '../../components/tempo/TempoGuide.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export function exerciseInfo(ctx: BlockCtx) {
  const { S, entry, ex, cardio, H, meaning, guidance, mode } = ctx
  // The tempo of the set up next (or of the last one, once all are done), and its guide.
  const tempoIdx = (() => {
    const k = entry.sets.findIndex((x) => !x.done && !isWarmupRow(x))
    return k >= 0 ? k : entry.sets.length - 1
  })()
  const bestHist = bestWeightFor(H, entry.id, meaning)
  const bestKept = H.exWeights?.[entry.id]?.w || 0
  const plan = entry.plan
  return {
    standingNote: exNoteFor(S, entry.id),
    // A note pinned at the gym you are at (lib/journal.js gymNoteFor): "seat 4" for this machine only.
    gymNote: gymNoteFor(S, entry.id),
    // An exercise kept per gym (#988): which gym (and brand) its numbers come from today.
    splitTag: splitLabel(S, entry.id, S.active?.gym?.name),
    // Only worth surfacing while there is still work left: once the exercise is finished, a note
    // telling you what to do in it is behind you, and the block is already long.
    pinnedNote: entry.sets.some((s) => !s.done) ? pinnedNoteFor(S, entry.id) : null,
    best: cardio
      ? 0
      : bestHist > 0 && bestKept > 0
        ? betterWeight(entry.id, bestHist, bestKept)
        : Math.max(bestHist, bestKept),
    tempoIdx,
    tempoNow: mode === 'reps' && tempoIdx >= 0 ? tempoOf(entry.target, entry.sets[tempoIdx]) : null,
    muscleTag: ex.tg || ex.bp ? (ex.tg && MUSCLE_NAME[ex.tg]) || ex.tg || ex.bp : null,
    /** The progression line's icon, by what the policy decided. */
    progIcon: !plan
      ? 'lightbulb'
      : plan.kind === 'up'
        ? 'arrowUp'
        : plan.kind === 'deload' || plan.prog?.deload
          ? 'arrowDown'
          : plan.kind === 'programme'
            ? 'calendar'
            : 'lightbulb',
    /** "aim for RPE 8" when the programme sets an effort. */
    aim:
      guidance?.prog?.rpe != null
        ? `aim for ${((r) => `${r.k} ${fmtNum(r.v)}`)(rpeAs(guidance.prog.rpe, effortOf(S)))}`
        : null,
  }
}

/** The tempo guide of the set up next; its Tick ticks that set. */
export function tempoGuideOf(ctx: BlockCtx, tempoIdx: number): TempoGuideOptions {
  const { entry, ex, editing, onToggle } = ctx
  const row = entry.sets[tempoIdx]
  return {
    tempo: tempoOf(entry.target, row),
    reps: guideReps(row, entry.target),
    name: exerciseNameText(ex),
    onTick: !editing && row && !row.done && !isSideSet(row) ? () => onToggle(tempoIdx) : null,
  }
}
