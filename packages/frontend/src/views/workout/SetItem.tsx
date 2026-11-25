import * as stylex from '@stylexjs/stylex'
import { styles, componentStyles } from '../Workout.styles.ts'
import type { ReactNode } from 'react'
import type { SetRow } from '../../lib/domain-types.ts'
import type { Side } from '../workout-block-types.ts'
import { setSpanAt } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import { maxRecordAt } from '../../lib/pyramid.ts'
import { SetVideoBadge, ActiveSetVideo } from '../../components/SetVideo.tsx'
import { setVideoOf } from '../../lib/set-videos.ts'
import { effortPickerSheet, setNoteSheet } from '../../sheets.tsx'
import Icon from '../../components/Icon.tsx'
import { isWarmupRow, isSideSet } from '../../lib/workout-model.ts'
import { RecordMark, RecordHintLine } from '../../components/SetRecord.tsx'
import { setNoteOf } from '../../lib/set-notes.ts'
import CardioEffortChip from '../../components/CardioEffortChip.tsx'
import { setBandsOf, toggleSetBand } from '../../lib/bands.ts'
import { BandChips } from '../../components/Bands.tsx'
import { setUI } from './set-ops.ts'
import SetDrops from './SetDrops.tsx'
import PlateLine from './PlateLine.tsx'
import SetSwipe from './SetSwipe.tsx'
import PlainSetRow from './PlainSetRow.tsx'
import SetMarks from './SetMarks.tsx'
import SideExtras from './SideExtras.tsx'
import SideRow from './SideRow.tsx'
import type { NumCol, EffortCol } from './set-columns.ts'
import type { BlockCtx } from './block-ctx.ts'

// One set of an exercise block (SetsCard.tsx): its row, or its L/R stack, and every line under it.
export default function SetItem({ ctx, s, i }: { ctx: BlockCtx; s: SetRow; i: number }) {
  const {
    S,
    entry,
    entryIdx,
    H,
    mode,
    cardio,
    perSide,
    onSetRowRef,
    bandsHere,
    effortOn,
    optsId,
    col1,
    col2,
    col3,
    inEx,
    trendSay,
    failSay,
    setNumOf,
    setTitle,
    openSetMenu,
    onField,
    swipeHint,
    swipeOn,
    mutSet,
    videosOn,
    videoAt,
    setVideoAt,
    recs,
    recBase,
    hint,
    hintAt,
  } = ctx
  const swipeRow = (s: SetRow, i: number, row: ReactNode) => (
    <SetSwipe ctx={ctx} s={s} i={i}>
      {row}
    </SetSwipe>
  )
  const plainRow = (s: SetRow, i: number) => <PlainSetRow ctx={ctx} s={s} i={i} />
  const sideRow = (
    s: SetRow,
    i: number,
    side: Side,
    col1: NumCol,
    col2: NumCol | null,
    col3: NumCol | EffortCol | null,
  ) => <SideRow ctx={ctx} s={s} i={i} side={side} col1={col1} col2={col2} col3={col3} />
  const sideExtras = (s: SetRow, i: number, side: Side) => <SideExtras ctx={ctx} s={s} i={i} side={side} />
  const loadLine = (key: string) => <PlateLine ctx={ctx} rowKey={key} />
  const recordLine = (i: number) => (
    <>
      {!!recs?.[i]?.length && <RecordMark kinds={recs[i]} assisted={recBase?.assisted} />}
      {hint && hintAt === i && <RecordHintLine hint={hint} />}
    </>
  )
  const warm = isWarmupRow(s)
  const warmBefore = i > 0 && isWarmupRow(entry.sets[i - 1])
  const isFirstWarmup = warm && !warmBefore
  // Numbering restarts per phase: with two warm-ups the first work set reads 1, not 3.
  const phaseNum = entry.sets.slice(0, i + 1).filter((x) => isWarmupRow(x) === warm).length
  // A timed per-side hold is an L row and an R row that delete and copy as one set, so they
  // also swipe as one: the L row's turn draws both, the R row's draws neither.
  const [spanStart, spanCount] = setSpanAt(entry.sets, i)
  const pairHead = spanCount === 2 && spanStart === i
  const pairTail = spanCount === 2 && spanStart !== i
  const video = setVideoOf(s)
  return (
    <div key={i}>
      {isFirstWarmup && <div className={'setph ' + stylex.props(styles.setph).className}>Warm-up</div>}
      {!warm && warmBefore && <div className={'setsep ' + stylex.props(styles.setsep).className} />}
      {/* A pyramid's Max set: the reps are what you managed, not a number to hit. */}
      {/* With the record to beat at this set's weight or heavier, from before this session. */}
      {!warm && s.max && (
        <div className={'setph ' + stylex.props(styles.setph).className}>
          Max: as many reps as you can
          {(() => {
            const rec = maxRecordAt(H.workouts, entry.id, s.w)
            if (!rec) return null
            return (
              ' · ' +
              (rec.w > 0
                ? rec.r === 1
                  ? `Record: ${rec.r} rep at ${fmtNum(rec.w) + ' ' + S.unit}`
                  : `Record: ${rec.r} reps at ${fmtNum(rec.w) + ' ' + S.unit}`
                : rec.r === 1
                  ? `Record: ${rec.r} rep`
                  : `Record: ${rec.r} reps`)
            )
          })()}
        </div>
      )}
      {!pairTail &&
        swipeRow(
          s,
          i,
          perSide && isSideSet(s) ? (
            // Unilateral set: the number sits beside a two-row L/R stack, each side logged and
            // ticked on its own (issue #60). Warm-ups split the same way as the work sets they
            // ramp toward, so a warm-up side set shows L/R too (#388).
            <div ref={(el) => onSetRowRef?.(i, el)} className={'setrow-side' + (s.done ? ' done' : '')}>
              <button
                type="button"
                className="n"
                aria-label={inEx(trendSay(i, failSay(s, warm ? `Warm-up ${phaseNum}` : `Set ${phaseNum}`)))}
                aria-describedby={optsId}
                title="More"
                onClick={() => openSetMenu(s, i)}
              >
                {phaseNum}
                <SetMarks ctx={ctx} s={s} i={i} />
              </button>
              <div className="side-rows">
                {sideRow(s, i, 'L', col1, col2, col3)}
                {sideExtras(s, i, 'L')}
                {sideRow(s, i, 'R', col1, col2, col3)}
                {sideExtras(s, i, 'R')}
              </div>
            </div>
          ) : pairHead ? (
            <>
              {plainRow(s, i)}
              {plainRow(entry.sets[i + 1] ?? {}, i + 1)}
            </>
          ) : (
            plainRow(s, i)
          ),
        )}
      {/* Cardio's "how hard it felt", on the row instead of only in the set menu (Q5). Its own
              line under the inputs, so a narrow phone keeps all three columns. */}
      {!pairTail && cardio && effortOn && !isWarmupRow(s) && (
        <div className={'cardio-eff-line ' + stylex.props(styles.cardioEffLine).className}>
          <CardioEffortChip
            value={s.rpe ?? null}
            onOpen={() => effortPickerSheet('rpe', s.rpe ?? null, (nv) => onField(i, 'rpe', nv), { cardio: true })}
          />
        </div>
      )}
      {swipeHint && swipeHint.i === i && swipeOn && (
        <div className={'swhint ' + stylex.props(componentStyles.swhint).className}>
          <button type="button" onClick={() => setUI({ swipeHint: null })}>
            <Icon name="swap" />
            <span>Psst: swipe a set. Left deletes, right copies.</span>
            <Icon name="xmark" />
          </button>
        </div>
      )}
      {loadLine(String(i))}
      {/* The bands this set is done with (lib/bands.js, Reddit): "15 × Red + Yellow". */}
      {/* Per-side sets too (beta 11-08): one band choice for the pair, both sides use it. */}
      {!pairTail && bandsHere && (
        <BandChips
          value={setBandsOf(s)}
          label={`Bands for set ${setNumOf(s, i)}`}
          onToggle={(id) => mutSet(i, (row) => toggleSetBand(row, id) ?? row)}
        />
      )}
      {/* The trophy a set earned, and how close the next one is (lib/set-records.js), under its plates. */}
      {!pairTail && recordLine(i)}
      {/* The set's own note (lib/set-notes.ts): a quiet line under the row, a tap edits it. */}
      {!pairTail && setNoteOf(s) && (
        <button
          type="button"
          className={'setnote-line ' + stylex.props(componentStyles.setnoteLine).className}
          aria-label={'Edit note' + ': ' + setNoteOf(s)}
          onClick={() => setNoteSheet(entryIdx, i, isWarmupRow(s) ? 'Warm-up' : `Set ${setNumOf(s, i)}`)}
        >
          <Icon name="note" />
          <span>{setNoteOf(s)}</span>
        </button>
      )}
      {/* The set's own form video: a badge, and the player right under the row on a tap. */}
      {!pairTail && video && (
        <>
          {videosOn && (
            <SetVideoBadge m={video} open={videoAt === i} onToggle={() => setVideoAt(videoAt === i ? null : i)} />
          )}
          {videosOn && videoAt === i && (
            <ActiveSetVideo
              m={video}
              at={{ entry: entryIdx, set: i }}
              label={setTitle(s, i)}
              refilmTitle={`Film ${setTitle(s, i)}`}
            />
          )}
        </>
      )}
      {/* Drop-sets and rest-pause bursts extend this same row — no long rest, no new set.
              A planned exercise arrives with these already filled in (applyIntensifierPlan);
              every value here is just as editable as the main row's own weight/reps. */}
      {!warm && mode === 'reps' && <SetDrops ctx={ctx} s={s} i={i} />}
    </div>
  )
}
