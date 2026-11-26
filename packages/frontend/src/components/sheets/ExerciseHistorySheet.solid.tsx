/** @jsxImportSource @solidjs/web */
/* ============================ exercise history ============================ */
// What you did on this exercise before, reachable mid-workout (issue #43): the curve first, then the
// last sessions set by set, so "what did I do last month" is answered without leaving the workout
// for Stats. migration-plan.md, B4; was ExerciseHistorySheet.tsx. Each part is a memo over the slice
// it reads, so a store tick in a running session does not redo the history, and the curve keeps its
// identity: the chart (still React, an island) drops its hover whenever `points` changes.
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { exView } from '../../lib/ex-unit.ts'
import { exOr, isAssisted } from '../../lib/exercises.ts'
import { fmtNum } from '../../lib/format.ts'
import { exerciseNameClass, exerciseNameFor } from '../../lib/exercise-name.ts'
import { isGymSplit, onlyPlace, placesOf } from '../../lib/gym-split.ts'
import { formulaOf } from '../../lib/onerm.ts'
import { exerciseHistory } from '../../lib/exercise-history.ts'
import { currentDbLoad } from '../../lib/dumbbells.ts'
import { repRecordTable } from '../../lib/set-records.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../Icon.solid.tsx'
import Segmented from '../ui/Segmented.solid.tsx'
import { curveOptions, metricUnit, relCurve, sessionRecords } from './ex-history/history-view.ts'
import PlaceChips from './ex-history/PlaceChips.solid.tsx'
import RepRecords from './ex-history/RepRecords.solid.tsx'
import SessionRow from './ex-history/SessionRow.solid.tsx'
import { FormVideosSection, LineChart } from './shared/react-sheet-parts.ts'

function ExerciseHistory(props: { exId: string }) {
  const exId = props.exId
  const ex = exOr(exId)
  const assisted = isAssisted(exId)
  // The exercise's sets, chart, best and 1RM in its own weight unit (#657); the volume line of a
  // session is this exercise's own, so it follows the same unit.
  const S = useStore.select((s) => s.S)
  const full = createMemo(() => exView(S(), exId))
  const fullWorkouts = createMemo(() => full().workouts)
  const exGym = createMemo(() => full().exGym)
  const places = createMemo(() => {
    fullWorkouts()
    exGym()
    return untrack(() => (isGymSplit(full(), exId) ? placesOf(full(), exId) : []))
  })
  const [place, setPlace] = createSignal('')
  const placeOn = createMemo(() => (places().some((p) => p.key === place()) ? place() : ''))
  const st = createMemo(() => onlyPlace(full(), exId, placeOn()))
  const workouts = createMemo(() => st().workouts)
  const volumeWarmups = createMemo(() => st().volumeWarmups)
  const bodyweight = createMemo(() => st().bodyweight)
  const dbLoad = createMemo(() => st().dbLoad)
  const unitOf = createMemo(() => st().unit)
  const formula = createMemo(() => formulaOf(st()))
  const h = createMemo(() => {
    workouts()
    volumeWarmups()
    return untrack(() => exerciseHistory(st(), exId))
  })
  const metric = createMemo(() => h().metric)
  const rel = createMemo(() => {
    workouts()
    bodyweight()
    dbLoad()
    return relCurve(untrack(st), exId, metric(), formula())
  })
  const [curve, setCurve] = createSignal('top')
  const canRel = () => rel().pts.length >= 2
  const onRel = () => curve() === 'bodyweight' && canRel()
  const onE1 = () => !onRel() && curve() === 'e1rm' && h().e1rmPoints.length > 0
  const unit = createMemo(() => metricUnit(metric(), unitOf()))
  const e1Best = createMemo(() => Math.max(0, ...h().e1rmPoints.map((p) => p.y)))
  const relBest = createMemo(() => Math.max(0, ...rel().pts.map((p) => p.y)))
  const curveOpts = createMemo(() => curveOptions(h(), canRel()))
  const points = createMemo(() => (onRel() ? rel().pts : onE1() ? h().e1rmPoints : h().points))
  const repTable = createMemo(() =>
    metric() === 'weight' ? repRecordTable(st(), exId, { as: currentDbLoad(st(), exId), formula: formula() }) : [],
  )
  const bestText = () =>
    onRel() ? fmtNum(relBest()) + ' % BW' : fmtNum(onE1() ? e1Best() : h().best) + ' ' + (onE1() ? unitOf() : unit())
  return (
    <Show
      when={h().total}
      fallback={
        <>
          <h3 class={exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
          <div class="empty">
            <div class="ico">
              <Icon name="history" />
            </div>
            No sessions logged yet
          </div>
        </>
      }
    >
      <h3 class={exerciseNameClass(ex)} style={{ 'margin-bottom': '2px' }}>
        {exerciseNameFor(ex)}
      </h3>
      <div class="muted small" style={{ 'margin-bottom': '10px' }}>
        Exercise history · {h().total === 1 ? `${h().total} session` : `${h().total} sessions`}
      </div>
      <Show when={places().length > 1}>
        <PlaceChips places={places()} value={placeOn()} onPick={setPlace} />
      </Show>
      <Show when={curveOpts().length > 1}>
        <Segmented
          class="seg-range"
          value={onRel() ? 'bodyweight' : onE1() ? 'e1rm' : 'top'}
          onChange={setCurve}
          options={curveOpts()}
        />
      </Show>
      <div class="chart" style={{ 'margin-top': '8px' }}>
        <ReactIsland
          component={LineChart}
          props={{
            points: points(),
            h: 140,
            unit: onRel() ? '% BW' : onE1() ? unitOf() : unit(),
            color: 'var(--blue)',
          }}
        />
      </div>
      <div class="small row" style={{ margin: '6px 0 4px', gap: '5px' }}>
        <Icon name="trophy" style={{ 'font-size': '14px', color: 'var(--gold-ink)' }} />
        Best: <b class="accent">{bestText()}</b>
      </div>
      <Show when={onRel()}>
        <div class="small dim">
          {rel().top
            ? 'Heaviest set as a share of body weight, per workout'
            : 'Estimated 1RM as a share of body weight, per workout'}
        </div>
      </Show>
      <Show when={repTable().length > 0}>
        <RepRecords rows={repTable()} unit={unitOf()} assisted={assisted} />
      </Show>
      <ReactIsland component={FormVideosSection} props={{ exId }} />
      <h4 class="sec">{h().sessions.length < h().total ? `Last ${h().sessions.length} sessions` : 'Sessions'}</h4>
      <div class="list">
        <For each={h().sessions}>
          {(s) => (
            <SessionRow
              s={s}
              exId={exId}
              st={st()}
              recs={sessionRecords(st(), exId, s, formula())}
              unit={unit()}
              assisted={assisted}
            />
          )}
        </For>
      </div>
    </Show>
  )
}

export const exerciseHistorySheet = (exId: string) => openSolidSheet(() => <ExerciseHistory exId={exId} />)
