import AutoRunRow from '../../components/AutoRunButton.tsx'
import { EXIDX } from '../../lib/exercises.ts'
import { isPerSide } from '../../lib/history.ts'
import { fmtWeight, fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.tsx'
import { whyText } from '../../lib/progression-copy.ts'
import { tempoGuideSheet, TempoTag } from '../../components/Tempo.tsx'
import { exerciseInfo, tempoGuideOf } from './exercise-info-core.ts'
import RefLine from './RefLine.tsx'
import PlanLine from './PlanLine.tsx'
import type { BlockCtx } from './block-ctx.ts'
import LadderNext from './LadderNext.tsx'

// What the full layouts show between an exercise's name and its sets (ExerciseBlock.tsx): tags,
// notes, the plan, last time and the progression line. The compact view leaves all of it out.
export default function ExerciseInfo({ ctx }: { ctx: BlockCtx }) {
  const { S, entry, ex, cardio, timed, editing, guidance, cfg, inEx, onProgressionSettings } = ctx
  const { standingNote, gymNote, splitTag, pinnedNote, best, tempoIdx, tempoNow, muscleTag, progIcon, aim } =
    exerciseInfo(ctx)
  // What the progression policy decided for this session, and why (issue #17). Computed when
  // the session was built so the reason matches the numbers already in the rows.
  const plan = entry.plan
  const openTempoGuide = () => tempoGuideSheet(tempoGuideOf(ctx, tempoIdx))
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
        {muscleTag && <span className="tag">{muscleTag}</span>}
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
          <Icon name={progIcon} />
          <span>
            <strong>{guidance.policyLabel}</strong> · {whyText(guidance.why)}
            {aim && <> · {aim}</>}
          </span>
        </button>
      )}
      {/* The skill ladder (lib/ladders.js): the next rung, and one tap to put it in the routine. */}
      {plan?.kind === 'ladder' && plan.next && EXIDX[plan.next] && <LadderNext entry={entry} next={plan.next} />}
    </>
  )
}
