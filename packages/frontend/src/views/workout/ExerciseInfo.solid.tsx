/** @jsxImportSource @solidjs/web */
// What the full layouts show between an exercise's name and its sets, in Solid (ExerciseInfo.tsx is
// the React one; what it says is exercise-info-core.ts): tags, notes, the plan, last time and the
// progression line. The compact view leaves all of it out.
import { createMemo, Show } from 'solid-js'
import AutoRunRow from '../../components/AutoRunButton.solid.tsx'
import { EXIDX } from '../../lib/exercises.ts'
import { isPerSide } from '../../lib/history.ts'
import { fmtWeight, fmtDate } from '../../lib/format.ts'
import Icon from '../../components/Icon.solid.tsx'
import { whyText } from '../../lib/progression-copy.ts'
import TempoTag from '../../components/TempoTag.solid.tsx'
import { tempoGuideSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import { exerciseInfo, tempoGuideOf } from './exercise-info-core.ts'
import RefLine from './RefLine.solid.tsx'
import PlanLine from './PlanLine.solid.tsx'
import LadderNext from './LadderNext.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

const noteIcon = { 'font-size': 'var(--fs-footnote)', 'margin-inline-end': '5px', 'vertical-align': '-2px' }

export default function ExerciseInfo(props: { ctx: BlockCtx }) {
  const c = () => props.ctx
  const info = createMemo(() => exerciseInfo(props.ctx))
  // What the progression policy decided for this session, and why (issue #17).
  const plan = () => c().entry.plan
  const ladderNext = () => {
    const p = plan()
    return p?.kind === 'ladder' && p.next && EXIDX[p.next] ? p.next : null
  }
  return (
    <>
      <div class="row" style={{ gap: '6px', 'flex-wrap': 'wrap', 'margin-bottom': '8px' }}>
        <Show when={c().cardio}>
          <span class="tag acc">
            <Icon name="figureRun" />
            Cardio
          </span>
        </Show>
        {/* A unilateral exercise is logged per side directly; the tag only flags that it is per-side. */}
        <Show when={!c().cardio && isPerSide(c().cfg)}>
          <span class="tag acc nocap">
            <Icon name="sides" />
            Per side
          </span>
        </Show>
        {/* Tempo (#572): the next set's, which is the exercise's unless that set has its own. */}
        <Show when={info().tempoNow}>
          {(tempo) => (
            <TempoTag tempo={tempo()} onClick={() => tempoGuideSheet(tempoGuideOf(props.ctx, info().tempoIdx))} />
          )}
        </Show>
        <Show when={info().muscleTag}>{(tag) => <span class="tag">{tag()}</span>}</Show>
        <Show when={c().ex.eq}>{(eq) => <span class="tag">{eq()}</span>}</Show>
        <Show when={info().best > 0}>
          <span class="tag nocap">Best: {fmtWeight(info().best, String(c().S.unit))}</span>
        </Show>
        <Show when={info().splitTag}>
          {(tag) => (
            <span class="tag nocap">
              <Icon name="mapPin" />
              {tag()}
            </span>
          )}
        </Show>
      </div>
      {/* Three notes can apply to one exercise and they are not interchangeable, so each keeps its
          own line and its own icon: the plan's instruction (cfg.note, from the routine), the
          standing fact about the movement (exNotes), and the message you pinned to yourself last
          session. Today's own note is edited through the button in the header and shown last. */}
      <Show when={c().cfg.note}>{(note) => <div class="exnote">{note()}</div>}</Show>
      <Show when={info().standingNote}>
        {(note) => (
          <div class="exnote">
            <Icon name="info" style={noteIcon} />
            {note()}
          </div>
        )}
      </Show>
      <Show when={info().gymNote}>
        {(note) => (
          <div class="exnote gym-pin" title={`Pinned at ${note().gym.name || 'My gym'}`}>
            <Icon name="mapPin" style={noteIcon} />
            {note().text}
          </div>
        )}
      </Show>
      <Show when={info().pinnedNote}>
        {(note) => (
          <div class="exnote" style={{ color: 'var(--yellow)' }}>
            <Icon name="pin" style={noteIcon} />
            {`From ${fmtDate(note().d, true)}:`} {note().note}
          </div>
        )}
      </Show>
      <Show when={c().entry.note}>{(note) => <div class="exnote">{note()}</div>}</Show>
      {/* Rows set for this one workout by a coach or planner (#972, lib/session-targets.js). */}
      <Show when={c().entry.sessionTarget}>
        {(target) => (
          <div class="exnote" style={{ display: 'flex', gap: '6px', 'align-items': 'baseline' }}>
            <Icon
              name="calendar"
              style={{ 'font-size': 'var(--fs-footnote)', flex: 'none', transform: 'translateY(1px)' }}
            />
            <span>
              {target().by
                ? `Today’s rows come from ${target().by}. Your routine stays as it is.`
                : 'Today’s rows were planned for this day. Your routine stays as it is.'}
            </span>
          </div>
        )}
      </Show>
      <AutoRunRow show={c().timed && !c().editing} target={c().entry.target}>
        <PlanLine ctx={c()} />
      </AutoRunRow>
      <RefLine ctx={c()} />
      <Show when={c().guidance && plan() && c().onProgressionSettings}>
        <button
          type="button"
          class={'progline' + (plan()?.kind === 'deload' ? ' warn' : '')}
          aria-label={c().inEx('Open exercise settings')}
          onClick={() => c().onProgressionSettings?.()}
        >
          <Icon name={info().progIcon} />
          <span>
            <strong>{c().guidance?.policyLabel}</strong> · {whyText(c().guidance?.why)}
            <Show when={info().aim}>{(aim) => <> · {aim()}</>}</Show>
          </span>
        </button>
      </Show>
      {/* The skill ladder (lib/ladders.js): the next rung, and one tap to put it in the routine. */}
      <Show when={ladderNext()}>{(next) => <LadderNext entry={c().entry} next={next()} />}</Show>
    </>
  )
}
