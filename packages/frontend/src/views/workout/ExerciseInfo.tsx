import AutoRunRow from '../../components/AutoRunButton.tsx'
import { EXIDX, betterWeight } from '../../lib/exercises.ts'
import { bestWeightFor, isPerSide, effortOf, pinnedNoteFor, exNoteFor } from '../../lib/history.ts'
import { fmtNum, fmtWeight, exerciseNameText, fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.tsx'
import { whyText } from '../../lib/progression-copy.ts'
import { rpeAs } from '../../lib/programmes.ts'
import { splitLabel } from '../../lib/gym-split.ts'
import { isWarmupRow, isSideSet } from '../../lib/workout-model.ts'
import { MUSCLE_NAME } from '../../lib/muscles.ts'
import { gymNoteFor } from '../../lib/journal.ts'
import { tempoGuideSheet, TempoTag } from '../../components/Tempo.tsx'
import { tempoOf, guideReps } from '../../lib/tempo.ts'
import RefLine from './RefLine.tsx'
import PlanLine from './PlanLine.tsx'
import type { BlockCtx } from './block-ctx.ts'
import LadderNext from './LadderNext.tsx'

// What the full layouts show between an exercise's name and its sets (ExerciseBlock.tsx): tags,
// notes, the plan, last time and the progression line. The compact view leaves all of it out.
export default function ExerciseInfo({ ctx }: { ctx: BlockCtx }) {
  const {
    S,
    entry,
    ex,
    cardio,
    timed,
    editing,
    H,
    meaning,
    guidance,
    cfg,
    mode,
    inEx,
    onToggle,
    onProgressionSettings,
  } = ctx
  const standingNote = exNoteFor(S, entry.id)
  // A note pinned at the gym you are at (lib/journal.js gymNoteFor): "seat 4" for this machine only.
  const gymNote = gymNoteFor(S, entry.id)
  // An exercise kept per gym (#988): which gym (and brand) its numbers come from today.
  const splitTag = splitLabel(S, entry.id, S.active?.gym?.name)
  // Only worth surfacing while there is still work left: once the exercise is finished, a note
  // telling you what to do in it is behind you, and the block is already long.
  const pinnedNote = entry.sets.some((s) => !s.done) ? pinnedNoteFor(S, entry.id) : null
  const bestHist = bestWeightFor(H, entry.id, meaning)
  const bestKept = H.exWeights?.[entry.id]?.w || 0
  const best = cardio
    ? 0
    : bestHist > 0 && bestKept > 0
      ? betterWeight(entry.id, bestHist, bestKept)
      : Math.max(bestHist, bestKept)
  // What the progression policy decided for this session, and why (issue #17). Computed when
  // the session was built so the reason matches the numbers already in the rows.
  const plan = entry.plan
  // The tempo of the set up next (or of the last one, once all are done), and its guide.
  const tempoIdx = (() => {
    const k = entry.sets.findIndex((x) => !x.done && !isWarmupRow(x))
    return k >= 0 ? k : entry.sets.length - 1
  })()
  const tempoNow = mode === 'reps' && tempoIdx >= 0 ? tempoOf(entry.target, entry.sets[tempoIdx]) : null
  const openTempoGuide = () => {
    const row = entry.sets[tempoIdx]
    tempoGuideSheet({
      tempo: tempoNow,
      reps: guideReps(row, entry.target),
      name: exerciseNameText(ex),
      onTick: !editing && row && !row.done && !isSideSet(row) ? () => onToggle(tempoIdx) : null,
    })
  }
  return (
    <>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {cardio && (
          <span className="tag acc">
            <Icon name="figureRun" />
            Cardio
          </span>
        )}
        {/* A unilateral exercise is logged per side directly (the L/R rows below for reps, a
          "Left"/"Right" tag on each doubled row for a timed hold), so the old "{n} per side"
          chip — which halved the combined total for display — is gone: the split is no longer
          derived, it is what you enter. The tag only flags that this is per-side. */}
        {!cardio && isPerSide(cfg) && (
          <span className="tag acc nocap">
            <Icon name="sides" />
            Per side
          </span>
        )}
        {/* Tempo (#572): the next set's, which is the exercise's unless that set has its own. */}
        {tempoNow && <TempoTag tempo={tempoNow} onClick={openTempoGuide} />}
        {(ex.tg || ex.bp) && <span className="tag">{(ex.tg && MUSCLE_NAME[ex.tg]) || ex.tg || ex.bp}</span>}
        {ex.eq && <span className="tag">{ex.eq}</span>}
        {best > 0 && <span className="tag nocap">Best: {fmtWeight(best, String(S.unit))}</span>}
        {splitTag && (
          <span className="tag nocap">
            <Icon name="mapPin" />
            {splitTag}
          </span>
        )}
      </div>
      {/* Three notes can apply to one exercise and they are not interchangeable, so each keeps its
        own line and its own icon: the plan's instruction (cfg.note, from the routine), the
        standing fact about the movement (exNotes), and the message you pinned to yourself last
        session. Today's own note is edited through the button in the header and shown last. */}
      {cfg.note && <div className="exnote">{cfg.note}</div>}
      {standingNote && (
        <div className="exnote">
          <Icon name="info" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
          {standingNote}
        </div>
      )}
      {gymNote && (
        <div className="exnote gym-pin" title={`Pinned at ${gymNote.gym.name || 'My gym'}`}>
          <Icon name="mapPin" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
          {gymNote.text}
        </div>
      )}
      {pinnedNote && (
        <div className="exnote" style={{ color: 'var(--yellow)' }}>
          <Icon name="pin" style={{ fontSize: 'var(--fs-footnote)', marginInlineEnd: 5, verticalAlign: '-2px' }} />
          {`From ${fmtDate(pinnedNote.d, true)}:`} {pinnedNote.note}
        </div>
      )}
      {entry.note && <div className="exnote">{entry.note}</div>}
      {/* Rows set for this one workout by a coach or planner (#972, lib/session-targets.js). */}
      {entry.sessionTarget && (
        <div className="exnote" style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
          <Icon
            name="calendar"
            style={{ fontSize: 'var(--fs-footnote)', flex: 'none', transform: 'translateY(1px)' }}
          />
          <span>
            {entry.sessionTarget.by
              ? `Today’s rows come from ${entry.sessionTarget.by}. Your routine stays as it is.`
              : 'Today’s rows were planned for this day. Your routine stays as it is.'}
          </span>
        </div>
      )}
      <AutoRunRow show={timed && !editing} target={entry.target}>
        <PlanLine ctx={ctx} />
      </AutoRunRow>
      <RefLine ctx={ctx} />
      {guidance && plan && onProgressionSettings && (
        <button
          type="button"
          className={'progline' + (plan.kind === 'deload' ? ' warn' : '')}
          aria-label={inEx('Open exercise settings')}
          onClick={onProgressionSettings}
        >
          <Icon
            name={
              plan.kind === 'up'
                ? 'arrowUp'
                : plan.kind === 'deload' || plan.prog?.deload
                  ? 'arrowDown'
                  : plan.kind === 'programme'
                    ? 'calendar'
                    : 'lightbulb'
            }
          />
          <span>
            <strong>{guidance.policyLabel}</strong> · {whyText(guidance.why)}
            {guidance.prog?.rpe != null && (
              <> · {`aim for ${((r) => `${r.k} ${fmtNum(r.v)}`)(rpeAs(guidance.prog.rpe, effortOf(S)))}`}</>
            )}
          </span>
        </button>
      )}
      {/* The skill ladder (lib/ladders.js): the next rung, and one tap to put it in the routine. */}
      {plan?.kind === 'ladder' && plan.next && EXIDX[plan.next] && <LadderNext entry={entry} next={plan.next} />}
    </>
  )
}
