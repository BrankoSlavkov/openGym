/** @jsxImportSource @solidjs/web */
// One set of an exercise block, in Solid (SetItem.tsx is the React one): its row, or its L/R stack,
// and every line under it. What it draws around the row is set-item-core.ts setItemInfo.
import { createMemo, onCleanup, Show, untrack } from 'solid-js'
import type { SetRow } from '../../lib/domain-types.ts'
import SetVideoBadge from '../../components/set-video/SetVideoBadge.solid.tsx'
import ActiveSetVideo from '../../components/set-video/ActiveSetVideo.solid.tsx'
import { effortPickerSheet, setNoteSheet } from '../../components/sheets/solid-sheets-lazy.ts'
import Icon from '../../components/Icon.solid.tsx'
import { isWarmupRow, isSideSet } from '../../lib/workout-model.ts'
import { RecordMark, RecordHintLine } from '../../components/SetRecord.solid.tsx'
import { setNoteOf } from '../../lib/set-notes.ts'
import CardioEffortChip from '../../components/CardioEffortChip.solid.tsx'
import { setBandsOf, toggleSetBand } from '../../lib/bands.ts'
import { BandChips } from '../../components/Bands.solid.tsx'
import { sx } from '../../solid/sx.ts'
import { styles, componentStyles } from '../Workout.styles.ts'
import { setUI } from './set-ops.ts'
import { setItemInfo } from './set-item-core.ts'
import SetDrops from './SetDrops.solid.tsx'
import PlateLine from './PlateLine.solid.tsx'
import SetSwipe from './SetSwipe.solid.tsx'
import PlainSetRow from './PlainSetRow.solid.tsx'
import SetMarks from './SetMarks.solid.tsx'
import SideExtras from './SideExtras.solid.tsx'
import SideRow from './SideRow.solid.tsx'
import type { BlockCtx } from './block-ctx.ts'

export default function SetItem(props: { ctx: BlockCtx; s: SetRow; i: number }) {
  const c = () => props.ctx
  const info = createMemo(() => setItemInfo(props.ctx, props.s, props.i))
  const sided = () => !!c().perSide && isSideSet(props.s)
  const note = () => setNoteOf(props.s)
  const video = () => (c().videosOn ? info().video : null)
  const recs = () => c().recs?.[props.i]
  // React calls a ref with null when its row goes; the list's row refs (onSetRowRef) expect that.
  onCleanup(() => untrack(() => props.ctx.onSetRowRef?.(props.i, null)))
  return (
    <div>
      <Show when={info().isFirstWarmup}>
        <div {...sx('setph', styles.setph)}>Warm-up</div>
      </Show>
      <Show when={!info().warm && info().warmBefore}>
        <div {...sx('setsep', styles.setsep)} />
      </Show>
      <Show when={info().maxText}>{(text) => <div {...sx('setph', styles.setph)}>{text()}</div>}</Show>
      <Show when={!info().pairTail}>
        <SetSwipe ctx={c()} s={props.s} i={props.i}>
          <Show
            when={sided()}
            fallback={
              <>
                <PlainSetRow ctx={c()} s={props.s} i={props.i} />
                <Show when={info().pairHead}>
                  <PlainSetRow ctx={c()} s={c().entry.sets[props.i + 1] ?? {}} i={props.i + 1} />
                </Show>
              </>
            }
          >
            {/* Unilateral set: the number sits beside a two-row L/R stack, each side logged and
                ticked on its own (issue #60). Warm-ups split the same way as the work sets they
                ramp toward, so a warm-up side set shows L/R too (#388). */}
            <div ref={(el) => c().onSetRowRef?.(props.i, el)} class={'setrow-side' + (props.s.done ? ' done' : '')}>
              <button
                type="button"
                class="n"
                aria-label={c().inEx(
                  c().trendSay(
                    props.i,
                    c().failSay(props.s, info().warm ? `Warm-up ${info().phaseNum}` : `Set ${info().phaseNum}`),
                  ),
                )}
                aria-describedby={c().optsId}
                title="More"
                onClick={() => c().openSetMenu(props.s, props.i)}
              >
                {info().phaseNum}
                <SetMarks ctx={c()} s={props.s} i={props.i} />
              </button>
              <div class="side-rows">
                <SideRow ctx={c()} s={props.s} i={props.i} side="L" col1={c().col1} col2={c().col2} col3={c().col3} />
                <SideExtras ctx={c()} s={props.s} i={props.i} side="L" />
                <SideRow ctx={c()} s={props.s} i={props.i} side="R" col1={c().col1} col2={c().col2} col3={c().col3} />
                <SideExtras ctx={c()} s={props.s} i={props.i} side="R" />
              </div>
            </div>
          </Show>
        </SetSwipe>
      </Show>
      {/* Cardio's "how hard it felt", on the row instead of only in the set menu (Q5). Its own
          line under the inputs, so a narrow phone keeps all three columns. */}
      <Show when={!info().pairTail && c().cardio && c().effortOn && !isWarmupRow(props.s)}>
        <div {...sx('cardio-eff-line', styles.cardioEffLine)}>
          <CardioEffortChip
            value={props.s.rpe ?? null}
            onOpen={() =>
              effortPickerSheet('rpe', props.s.rpe ?? null, (nv) => c().onField(props.i, 'rpe', nv), { cardio: true })
            }
          />
        </div>
      </Show>
      <Show when={c().swipeHint?.i === props.i && c().swipeOn}>
        <div {...sx('swhint', componentStyles.swhint)}>
          <button type="button" onClick={() => setUI({ swipeHint: null })}>
            <Icon name="swap" />
            <span>Psst: swipe a set. Left deletes, right copies.</span>
            <Icon name="xmark" />
          </button>
        </div>
      </Show>
      <PlateLine ctx={c()} rowKey={String(props.i)} />
      {/* The bands this set is done with (lib/bands.js), one choice for both sides of a pair. */}
      <Show when={!info().pairTail && c().bandsHere}>
        <BandChips
          value={setBandsOf(props.s)}
          label={`Bands for set ${c().setNumOf(props.s, props.i)}`}
          onToggle={(id) => c().mutSet(props.i, (row) => toggleSetBand(row, id) ?? row)}
        />
      </Show>
      {/* The trophy a set earned, and how close the next one is (lib/set-records.js), under its plates. */}
      <Show when={!info().pairTail}>
        <Show when={recs()?.length}>
          <RecordMark kinds={recs()} assisted={c().recBase?.assisted} />
        </Show>
        <Show when={c().hint && c().hintAt === props.i}>
          <RecordHintLine hint={c().hint} />
        </Show>
      </Show>
      {/* The set's own note (lib/set-notes.ts): a quiet line under the row, a tap edits it. */}
      <Show when={!info().pairTail && note()}>
        <button
          type="button"
          {...sx('setnote-line', componentStyles.setnoteLine)}
          aria-label={'Edit note' + ': ' + note()}
          onClick={() =>
            setNoteSheet(c().entryIdx, props.i, info().warm ? 'Warm-up' : `Set ${c().setNumOf(props.s, props.i)}`)
          }
        >
          <Icon name="note" />
          <span>{note()}</span>
        </button>
      </Show>
      {/* The set's own form video: a badge, and the player right under the row on a tap. */}
      <Show when={!info().pairTail && video()}>
        {(m) => (
          <>
            <SetVideoBadge
              m={m()}
              open={c().videoAt === props.i}
              onToggle={() => c().setVideoAt(c().videoAt === props.i ? null : props.i)}
            />
            <Show when={c().videoAt === props.i}>
              <ActiveSetVideo
                m={m()}
                at={{ entry: c().entryIdx, set: props.i }}
                label={c().setTitle(props.s, props.i)}
                refilmTitle={`Film ${c().setTitle(props.s, props.i)}`}
              />
            </Show>
          </>
        )}
      </Show>
      {/* Drop-sets and rest-pause bursts extend this same row: no long rest, no new set. A planned
          exercise arrives with these already filled in (applyIntensifierPlan); every value here
          is just as editable as the main row's own weight/reps. */}
      <Show when={!info().warm && c().mode === 'reps'}>
        <SetDrops ctx={c()} s={props.s} i={props.i} />
      </Show>
    </div>
  )
}
