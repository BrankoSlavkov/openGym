import { componentStyles } from './Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './Stats.styles.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import { scrollToTop } from '../lib/scroll-top.ts'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { countedS } from '../lib/counted-log.ts'
import { dayPhotosOf, serverTakesDayPhotos } from '../lib/day-photos.ts'
import { EXIDX, matchExercise, betterWeight, isAssisted } from '../lib/exercises.ts'
import BodyWeightNow, { bwAvgOverlay } from '../components/BodyWeightNow.tsx'
import {
  lastBW,
  setLabel,
  modeOf,
  effortOf,
  entriesForExercise,
  metricEntriesForExercise,
  metricModeForEntry,
  bestWeightForEntry,
  completedRepsOf,
  workoutDay,
  workoutAt,
  lifetimeVolume,
} from '../lib/history.ts'
import {
  fmtNum,
  fmtDate,
  fmtVol,
  fmtDur,
  todayISO,
  isoOf,
  weekKey,
  weekStartOf,
  exerciseNameText,
} from '../lib/format.ts'
import { entryTimes, exerciseTimeRows } from '../lib/exercise-time.ts'
import { speedUnitOf, speedLabel, toSpeed } from '../lib/speed.ts'
import { exerciseNameFor, exerciseNameClass } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { lifetimeTotals, likenessOf } from '../lib/lifetime.ts'
import { LB_KG } from '../lib/units.ts'
import CardioWeekCard from '../components/CardioWeek.tsx'
import {
  bwSheet,
  goalSheet,
  calendarSheet,
  dayOverrideSheet,
  workoutDetailSheet,
  exerciseHistorySheet,
  WorkoutRow,
  bwDeltaColor,
  weighInsSheet,
} from '../sheets.tsx'
import LineChart from '../components/LineChart.tsx'
import WeightRate from '../components/WeightRate.tsx'
import Heatmap from '../components/Heatmap.tsx'
import Icon from '../components/Icon.tsx'
import { StreakCard } from '../components/Streak.tsx'
import { ChallengesStatsCard } from '../components/Challenges.tsx'
import { wrappedYears } from '../lib/wrapped.ts'
import { openWrapped, openMonthStory } from '../lib/wrapped-ui.ts'
import DailyFormCard from '../components/DailyFormCard.tsx'
import { offeredMonth, monthLabel } from '../lib/month-story.ts'
import { streakInfo } from '../lib/streak.ts'
import { reportSheet } from '../components/ReportSheet.tsx'
import { muscleTargetsSheet } from '../components/WeeklySets.tsx'
import { TARGET_MUSCLES, targetOf, statusOf } from '../lib/muscle-targets.ts'
import { BarRow, StackBar, ChartLegend } from '../components/StatBars.tsx'
import { StrengthLevelsCard } from '../components/StrengthLevel.tsx'
import BodyMap, { BodyMapLegend } from '../components/BodyMap.tsx'
import {
  loadOfWeeklyPlan,
  loadOfWorkouts,
  muscleBalanceWindow,
  rankOf,
  MUSCLES,
  MUSCLE_NAME,
  musclesOf,
} from '../lib/muscles.ts'
import { fatigueOf, strengthOf, STRENGTH_FLOOR, LB_TO_KG } from '../lib/recovery.ts'
import { strengthExerciseRowsForMuscle } from '../lib/strength-exercises.ts'
import {
  fatigueStateOf,
  fatigueRecoveryMs,
  fmtRecoveryIn,
  recoveryEtas,
  fmtRecoveryShort,
  fmtReadyAt,
} from '../lib/recovery-view.ts'
import { e1rmSeries, best1RM, formulaOf } from '../lib/onerm.ts'
import { currentDbLoad, workoutAs } from '../lib/dumbbells.ts'
import { maxRepsSeries } from '../lib/pyramid.ts'
import { weighInAt } from '../lib/bodyweight.ts'
import { perSetSessions, perSetLines, dropOffSet } from '../lib/per-set.ts'
import { relativeSeries } from '../lib/relative-strength.ts'
import {
  hasEffort,
  hasEstimableEffort,
  displayScale,
  scaleName,
  toScale,
  avgRir,
  effortSummary,
  effortWeeks,
  effortHistogram,
  isHardSet,
  HARD_RIR,
  rirOf,
} from '../lib/effort.ts'
import { anchorsByWorkout, resolveSetRir } from '../lib/recovery.ts'
import { Button, Segmented, SelectRow, Row, MenuButton } from '../components/ui.tsx'
import { tappable } from '../lib/use-sheet-keyboard.ts'
import { isWarmupRow } from '../lib/workout-model.ts'
import { exView, exUnitOf, shownWeight } from '../lib/ex-unit.ts'
import { isOn } from '../lib/modules.ts'
import { activityStimuli } from '../lib/activities.ts'
import type { AppState, EntryTarget, MuscleTargetRange, SetRow, Workout, WorkoutEntry } from '../lib/domain-types.ts'
import type { PerSetSession } from '../lib/per-set.ts'
import type { MuscleSource } from '../lib/muscles.ts'
import type { ProfileState } from '../store/useStore.ts'
import type { ChartPoint } from '../components/LineChart.tsx'
import type { ModuleId } from '../lib/modules.ts'

/** One workout's point on the exercise chart, with the sets behind it. */
interface ExPoint {
  t: number
  y: number
  d: string | undefined
  sets: SetRow[]
  target: EntryTarget | null | undefined
}

// A field of a stored object read as found (old documents name some fields differently).
const fieldOf = (o: object | null | undefined, key: string): unknown =>
  o ? Object.getOwnPropertyDescriptor(o, key)?.value : undefined
const textOf = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' || v === true ? String(v) : ''
// An old entry may carry its exercise inline (`entry.exercise`); read it only as muscle facts.
const inlineExercise = (entry: WorkoutEntry): MuscleSource | null =>
  'exercise' in entry && entry.exercise && typeof entry.exercise === 'object' ? entry.exercise : null
import type { TargetStatus } from '../lib/muscle-targets.ts'

/** One muscle's bar on the Muscles card: its sets (a week, or the weekly average), range and plan tick. */
interface MuscleRow {
  m: string
  v: number
  range: MuscleTargetRange | null
  plan: number | null
}

// Set 1 to 5 on the per-set chart — system colours, so each line keeps its hue in dark mode.
const SET_COLORS = ['var(--blue)', 'var(--green)', 'var(--orange)', 'var(--purple)', 'var(--pink)']

// The date range buttons under Body weight, and since issue #511 under Exercise progress too.
// In days, 0 = everything.
const rangeOptions = () => [
  { value: 30, label: '1M' },
  { value: 90, label: '3M' },
  { value: 365, label: '1Y' },
  { value: 0, label: 'All' },
]
// Where a range starts, in ms. Worked out once per pick rather than from each render's clock, so
// the memoised chart arrays below keep their identity (LineChart drops its hover on a new one).
const rangeStart = (days: number) => (days ? Date.now() - days * 86400000 : 0)
// Recent workouts on Overview: three, then History has them all.
const RECENT_ROWS = 3

// Which muscles the training in a window actually hit — and, the point of the card,
// which ones it keeps missing. Shading is relative within the window (lib/muscles.js).
function latestMuscleTraining(workouts: readonly Workout[] | null | undefined) {
  const latest: Record<string, number> = {}
  for (const workout of workouts || []) {
    const timestamp = workoutAt(workout)
    if (!Number.isFinite(timestamp)) continue
    for (const entry of workout.entries || []) {
      if (!(entry.sets || []).some((set) => set?.done === true && !isWarmupRow(set))) continue
      const exercise = (entry.id && EXIDX[entry.id]) || inlineExercise(entry) || entry
      for (const slug of Object.keys(musclesOf(exercise))) {
        const seen = latest[slug]
        if (seen == null || timestamp > seen) latest[slug] = timestamp
      }
    }
  }
  return latest
}

export const FATIGUE_LEVELS = [
  { at: 0, level: 0 },
  { at: 0.15, level: 1 },
  { at: 0.25, level: 2 },
  { at: 0.4, level: 3 },
  { at: 0.55, level: 4, exclusive: true },
]

export const STRENGTH_LEVELS = [
  { at: STRENGTH_FLOOR, level: 0 },
  { at: 0.625, level: 1 },
  { at: 0.75, level: 2 },
  { at: 0.875, level: 3 },
  { at: 1, level: 4 },
]

// The time the fatigue and strength figures are worked out for: taken again once a minute (they
// decay with it) and whenever the data they read changes, but not on every render. It used to be
// Date.now() of each render, so every useMemo below that depends on it ran again on any tap on
// this screen (a chip, a week arrow): the whole history walked twice per tap. Hidden, the minute
// is not counted; shown again, it is taken at once.
function useNow(...data: unknown[]) {
  const [tick, setTick] = useState(0)
  useEffect(() => {
    const onTick = () => {
      if (!document.hidden) setTick((n) => n + 1)
    }
    const iv = setInterval(onTick, 60000)
    document.addEventListener('visibilitychange', onTick)
    return () => {
      clearInterval(iv)
      document.removeEventListener('visibilitychange', onTick)
    }
  }, [])
  return useMemo(() => Date.now(), [tick, ...data])
}

/**
 * Return the whole weeks since a completed muscle-training timestamp.
 *
 * @param {number} now Current render-time timestamp in milliseconds.
 * @param {number} lastTrained Timestamp of the latest completed training event.
 * @returns {number} Non-negative whole weeks, including zero for ages under seven days.
 */
export function weeksSinceTraining(now: number, lastTrained: number) {
  return Math.max(0, Math.floor((now - lastTrained) / 86400000 / 7))
}

function FatigueLegend() {
  return (
    <div className="hm-legend hm-fatigue" aria-label="Fatigue">
      <span>Fatigued</span>
      <div className="hm-c l4" />
      <span>Recovering</span>
      <div className="hm-c l2" />
      <span>Ready</span>
      <div className="hm-c l0" />
    </div>
  )
}

/* The three map bands as one zone bar: a marker at the selected muscle's value with the
   percentage above it, the 0–100% endpoints below, and each band's name under its own
   zone. Zones are the legend's own ramp (grey ready, yellow recovering, red fatigued) and
   their boundaries match fatigueStateOf, so the bar and the map shade never disagree. */
function FatigueBar({ value }: { value: number }) {
  const pct = Math.round(Math.min(1, Math.max(0, value)) * 100)
  const at = `clamp(0px, calc(${pct}% - 1.5px), calc(100% - 3px))`
  const atValue = `clamp(16px, ${pct}%, calc(100% - 16px))`
  return (
    <>
      <div className="fbarwrap">
        <div
          className={'fbar ' + stylex.props(componentStyles.fbar).className}
          role="img"
          aria-label={`${'Fatigue'}: ${pct}% · ${fatigueLabel(value)}`}
        >
          <span className="zone ready" />
          <span className="zone recovering" />
          <span className="zone fatigued" />
        </div>
        <span className="knob" style={{ insetInlineStart: at }} />
        <span className="fval" style={{ insetInlineStart: atValue }}>
          {pct}%
        </span>
      </div>
      <div className={'fends ' + stylex.props(styles.fends).className}>
        <span>0%</span>
        <span>100%</span>
      </div>
      <div className={'fzones ' + stylex.props(componentStyles.fzones).className}>
        <span className="z ready">Ready</span>
        <span className="z recovering">Recovering</span>
        <span className="z fatigued">Fatigued</span>
      </div>
    </>
  )
}

function StrengthLegend() {
  return (
    <div className="hm-legend hm-strength" aria-label="Strength">
      <span>
        1 <span className="dim">full</span>
      </span>
      <div className="hm-c l4" />
      <div className="hm-c l3" />
      <div className="hm-c l2" />
      <div className="hm-c l1" />
      <div className="hm-c l0" />
      <span>
        {fmtNum(STRENGTH_FLOOR)} <span className="dim">floor</span>
      </span>
    </div>
  )
}

function fatigueLabel(value: number) {
  const state = fatigueStateOf(value)
  return state === 'ready' ? 'Ready' : state === 'recovering' ? 'Recovering' : 'Fatigued'
}

// The user's own last registered bodyweight, in kg: the body-mass part of a bodyweight
// exercise's load for fatigue and for estimated effort, so both read the same set the same way.
function profileBodyweightKg(S: AppState) {
  const entries = S.bodyweight || []
  if (!entries.length) return null
  const last = entries
    .slice()
    .sort((a, b) => String(a.d).localeCompare(String(b.d)))
    .at(-1)
  if (!last || !(last.w > 0)) return null
  return S.unit === 'lb' ? last.w * LB_TO_KG : last.w
}

// The weeks a window spans, so a 30-day, 90-day or all-time window reads as sets a week and can sit
// against the same weekly target range as this week does. All time runs from the first workout.
function weeksIn(win: number, workouts: readonly Workout[] | null | undefined, now: number) {
  if (win) return win / 7
  const first = Math.min(...(workouts || []).map(workoutAt).filter(Number.isFinite))
  return Number.isFinite(first) ? Math.max(1, (now - first) / (7 * 86400000)) : 1
}
const round1 = (n: unknown) => Math.round((Number(n) || 0) * 10) / 10
const MUSCLE_ROWS = 5
const SET_STATUS: Record<TargetStatus, () => string> = {
  below: () => 'room for more',
  in: () => 'in range',
  above: () => 'above range',
}

/* Muscles (stats redesign): one card where there were three lists of sets per muscle ("Muscle
   balance", "Sets per muscle this week", "Weekly muscle volume"). The map on top, then one bar per
   main muscle against its target range (lib/muscle-targets.js): Completed counts the sets you did
   (a week, or the weekly average of a longer window), Planned the sets your plan programs in a
   week. This week's plan rides along on the Completed bars as a tick, so the old "11/11 · 100%"
   is still there to read. Fatigue and Strength stay one tap away in the same card. */
function MusclesCard({ S, planFocus = false }: { S: ProfileState; planFocus?: boolean }) {
  const nav = useNavigate()
  const [view, setView] = useState('sets')
  const [mode, setMode] = useState(planFocus ? 'planned' : 'done')
  const [win, setWin] = useState(7)
  const [weekOffset, setWeekOffset] = useState(0)
  const [hard, setHard] = useState(false)
  const [sel, setSel] = useState<string | null>(null)
  const [more, setMore] = useState(false)
  const [missOpen, setMissOpen] = useState(false)
  const now = useNow(S)
  const workouts = S.workouts
  const bodyweightKg = useMemo(() => profileBodyweightKg(S), [S.bodyweight, S.unit])
  // Runs and matches (lib/activities.js) load the muscles they use, next to the workouts.
  const fatigue = useMemo(
    () => fatigueOf(workouts, now, { bodyweightKg, unit: S.unit, activities: activityStimuli(S, now) }),
    [workouts, now, bodyweightKg, S.unit, S.activities, S.activityRecovery],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const strength = useMemo(
    () => strengthOf(workouts, now, { bodyweightKg, unit: S.unit }),
    [workouts, now, bodyweightKg, S.unit],
  )
  const muscleExercises = useMemo(() => (sel ? strengthExerciseRowsForMuscle(S, now, sel) : []), [S, now, sel])
  const lastTrained = useMemo(() => latestMuscleTraining(workouts), [workouts])
  const strengthHint = (slug: string) => {
    const at = lastTrained[slug]
    if (at == null) return 'not trained'
    const weeks = weeksSinceTraining(now, at)
    return `Weeks since training: ${weeks}`
  }
  const toggleSel = (m: string) => setSel((s) => (s === m ? null : m))
  const reset = () => {
    setSel(null)
    setMore(false)
  }
  // The exercises for a muscle (#553): the untrained chips, and an untrained muscle picked.
  const openMuscle = (m: string) => nav('/muscles?m=' + encodeURIComponent(m), { state: { from: '/stats' } })
  const findExercises = (m: string) => (
    <button
      type="button"
      className="mchip mfind"
      data-find-exercises={m}
      aria-label={`Exercises for ${MUSCLE_NAME[m]}`}
      onClick={() => openMuscle(m)}
    >
      Exercises
      <Icon name="chevronRight" />
    </button>
  )
  const selFatigue = sel ? fatigue[sel] || 0 : 0
  const selRecovery = sel ? fatigueRecoveryMs(selFatigue, sel) : { toRecoveringMs: null, toReadyMs: null }
  const etas = useMemo(() => recoveryEtas(fatigue, now), [fatigue, now])

  const ws = weekStartOf(S)
  const currentWeek = weekKey(todayISO(), ws)
  const selectedWeekDate = new Date(currentWeek + 'T12:00:00')
  selectedWeekDate.setDate(selectedWeekDate.getDate() + weekOffset * 7)
  const selectedWeek = isoOf(selectedWeekDate)
  const weekly = win === 7
  const planned = mode === 'planned'
  const inWin = weekly
    ? workouts.filter((workout) => {
        const day = workoutDay(workout)
        return !!day && weekKey(day, ws) === selectedWeek
      })
    : muscleBalanceWindow(workouts, win, now, todayISO(), ws)
  // Counting only the sets taken near failure turns the bars from "where did the volume go" into
  // "where did the stimulus go". Offered only when the window holds ratings at all, since with
  // none the hard view would just be empty and read as "you trained nothing".
  const rated = inWin.some((w) => (w.entries || []).some((e) => (e.sets || []).some((s) => s.done && isHardSet(s))))
  const on = !planned && !weekly && hard && rated
  const done = loadOfWorkouts(inWin, on ? isHardSet : null)
  const plan = loadOfWeeklyPlan(S)
  const hasPlan = Object.values(plan).some((v) => v > 0)
  const weeks = weekly ? 1 : weeksIn(win, inWin, now)
  const tickOn = !planned && weekly && weekOffset === 0 && hasPlan
  const rowOf = (m: string): MuscleRow => ({
    m,
    v: round1(planned ? plan[m] : (done[m] || 0) / weeks),
    range: targetOf(S, m),
    plan: tickOn ? round1(plan[m]) : null,
  })
  // The ten main muscles (they have a target range), most sets first, and any other muscle that got
  // or is planned sets after them. Five rows until Show more; a muscle not trained and not on a row
  // is a chip under the bars, so each muscle shows up once.
  const byLoad = (a: MuscleRow, b: MuscleRow) =>
    b.v - a.v || (b.plan || 0) - (a.plan || 0) || MUSCLES.indexOf(a.m) - MUSCLES.indexOf(b.m)
  const main = TARGET_MUSCLES.map(rowOf).sort(byLoad)
  const extra = MUSCLES.filter((m) => !TARGET_MUSCLES.includes(m))
    .map(rowOf)
    .filter((r) => r.v > 0 || (r.plan ?? 0) > 0)
    .sort(byLoad)
  const all = [...main, ...extra]
  // One scale for every row, so a longer bar is more sets wherever it sits.
  const top = Math.max(1, ...all.map((r) => Math.max(r.v, r.plan || 0, r.range ? r.range[1] : 0))) * 1.08
  const rows = sel ? [rowOf(sel)] : more ? all : all.slice(0, MUSCLE_ROWS)
  const onRows = new Set(rows.map((r) => r.m))
  const missed = planned ? [] : MUSCLES.filter((m) => !((done[m] ?? 0) > 0) && !onRows.has(m))
  const empty = planned ? !hasPlan : !inWin.length && !tickOn
  const selFind = sel && !planned && !((done[sel] ?? 0) > 0)

  const barRow = (r: MuscleRow) => {
    const name = MUSCLE_NAME[r.m]
    const status = r.range ? statusOf(r.v, r.range) : null
    const label = [name + ': ' + `${fmtNum(r.v)} sets`]
    if (r.range && status) label.push('Target range' + ' ' + r.range[0] + '–' + r.range[1], SET_STATUS[status]())
    if (r.plan != null) label.push('Planned' + ' ' + `${fmtNum(r.plan)} sets`)
    return (
      <BarRow
        key={r.m}
        data-muscle-volume={r.m}
        className={sel === r.m ? 'on' : ''}
        label={name}
        tone={status || 'neutral'}
        fill={r.v / top}
        band={r.range ? [r.range[0] / top, r.range[1] / top] : null}
        tick={r.plan != null && r.plan > 0 ? r.plan / top : null}
        value={
          <>
            <b>{fmtNum(r.v)}</b>
            {r.range && (
              <span className={'sbar-of ' + stylex.props(styles.sbarOf).className}>
                {' '}
                / {r.range[0]}–{r.range[1]}
              </span>
            )}
          </>
        }
        ariaLabel={label.join(', ')}
      />
    )
  }
  const periodOpts = [
    { value: 7, label: 'Week' },
    { value: 30, label: '30d' },
    { value: 90, label: '90d' },
    { value: 0, label: 'All' },
  ]

  return (
    <div className="card muscles-card" id="weekly-volume" data-tour="stats-body" data-muscles>
      <h2>Muscles</h2>
      <Segmented
        className="seg-range"
        of="Muscles"
        value={view}
        onChange={(v) => {
          setView(v)
          setMore(false)
        }}
        options={[
          { value: 'sets', label: 'Sets' },
          { value: 'fatigue', label: 'Fatigue' },
          { value: 'strength', label: 'Strength' },
        ]}
      />
      {view === 'sets' ? (
        <div data-weekly-volume-comparison data-mode={mode} data-week={weekly && !planned ? selectedWeek : undefined}>
          {/* One line of controls: what to count, and over which stretch. */}
          <div className={'mus-ctl ' + stylex.props(componentStyles.musCtl).className}>
            <Segmented
              className="seg-inline mus-mode"
              value={mode}
              onChange={(v) => {
                setMode(v)
                reset()
              }}
              options={[
                { value: 'done', label: 'Completed' },
                { value: 'planned', label: 'Planned' },
              ]}
            />
            {!planned && (
              <MenuButton
                title="Period"
                value={win}
                options={periodOpts}
                onChange={(v) => {
                  setWin(v)
                  setWeekOffset(0)
                  reset()
                }}
              />
            )}
          </div>
          {planned ? (
            <div className="mus-cap small dim">Planned sets per week, from your plan.</div>
          ) : weekly ? (
            <div className={'mus-week ' + stylex.props(componentStyles.musWeek).className}>
              <button
                className="iconbtn sm"
                aria-label="Previous week"
                onClick={() => {
                  setWeekOffset((offset) => offset - 1)
                  reset()
                }}
              >
                <Icon name="chevronLeft" />
              </button>
              <span className="small">{`Week of ${fmtDate(selectedWeek)}`}</span>
              <button
                className="iconbtn sm"
                aria-label="Next week"
                disabled={weekOffset === 0}
                onClick={() => {
                  setWeekOffset((offset) => Math.min(0, offset + 1))
                  reset()
                }}
              >
                <Icon name="chevronRight" />
              </button>
            </div>
          ) : (
            <div className="mus-cap row between">
              <span className="small dim">{on ? 'by hard sets' : 'Average sets a week'}</span>
              {rated && (
                <Button
                  size="sm"
                  icon="gauge"
                  aria-pressed={on}
                  className={on ? 'mus-hard on' : 'mus-hard'}
                  onClick={() => {
                    setHard((h) => !h)
                    setSel(null)
                  }}
                >
                  {on ? 'Hard' : 'All'}
                </Button>
              )}
            </div>
          )}
          <BodyMap
            className="tappable"
            load={planned ? plan : done}
            body={S.body}
            selected={sel}
            onMuscle={toggleSel}
          />
          <BodyMapLegend />
          {empty ? (
            <div className="muted small">
              {planned ? 'No muscle volume planned.' : 'No workouts in this period yet.'}
            </div>
          ) : (
            <>
              <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className}>{rows.map(barRow)}</div>
              {selFind && (
                <div className={'sbar-find ' + stylex.props(componentStyles.sbarFind).className}>
                  {findExercises(sel)}
                </div>
              )}
              {!sel && all.length > MUSCLE_ROWS && (
                <Button
                  className="weekly-volume-toggle"
                  trailingIcon={more ? 'chevronUp' : 'chevronDown'}
                  aria-expanded={more}
                  aria-label={nameIn('Muscles', more ? 'Show less' : 'Show more')}
                  onClick={() => setMore((v) => !v)}
                >
                  {more ? 'Show less' : 'Show more'}
                </Button>
              )}
              <div className={'mus-key ' + stylex.props(componentStyles.musKey).className}>
                {/* The fill is the figure at the end of its row; the key names the two marks that
                are not written out: the range and the plan. */}
                <ChartLegend
                  items={[
                    { key: 'r', mark: 'band', label: 'Target range' },
                    ...(tickOn ? [{ key: 'p', mark: 'tick', label: 'Planned' }] : []),
                  ]}
                />
                <Button size="sm" variant="ghost" icon="slider" onClick={muscleTargetsSheet}>
                  Ranges
                </Button>
              </div>
            </>
          )}
          {!sel && missed.length > 0 && inWin.length > 0 && (
            <>
              {/* Folded to one line with its count, the chips a tap away; a chip opens the exercises
            for that muscle (#553). A muscle on a row above is not repeated here. */}
              <button
                type="button"
                className={'mus-miss ' + stylex.props(componentStyles.musMiss).className}
                aria-expanded={missOpen}
                onClick={() => setMissOpen((o) => !o)}
              >
                <span>{on ? 'No hard sets in this period' : 'Not trained in this period'}</span>
                <span className={'mus-miss-n ' + stylex.props(styles.musMissN).className}>{missed.length}</span>
                <Icon name={missOpen ? 'chevronUp' : 'chevronDown'} className="chev" />
              </button>
              {missOpen && (
                <div className="mchips">
                  {missed.map((m) => (
                    <button
                      type="button"
                      key={m}
                      className="mchip miss"
                      data-muscle={m}
                      aria-label={`Exercises for ${MUSCLE_NAME[m]}`}
                      onClick={() => openMuscle(m)}
                    >
                      {MUSCLE_NAME[m]}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : view === 'fatigue' ? (
        <>
          <BodyMap
            className="tappable hm-fatigue"
            load={fatigue}
            thresholds={FATIGUE_LEVELS}
            body={S.body}
            selected={sel}
            onMuscle={toggleSel}
          />
          <FatigueLegend />
          <div className="muted small" style={{ marginTop: 10 }}>
            Fatigue shows how recently each muscle was trained. High means rest.
          </div>
          {/* Recovery in hours (gm-live 1.4.5): when each tired muscle is ready again, from the same
          half-life model, assuming you rest it. Soonest first; a tap shows it on the map. */}
          {etas.length > 0 && (
            <div className={'rec-etas ' + stylex.props(styles.recEtas).className} data-recovery-etas>
              <div className={'rec-etas-h ' + stylex.props(styles.recEtasH).className}>Ready again</div>
              {etas.map((e) => (
                <button
                  type="button"
                  key={e.slug}
                  className={'rec-eta' + (sel === e.slug ? ' on' : '')}
                  data-eta={e.slug}
                  aria-pressed={sel === e.slug}
                  aria-label={`${MUSCLE_NAME[e.slug]} ready in ${fmtRecoveryShort(e.ms)} (${fmtReadyAt(e.at, now)})`}
                  onClick={() => toggleSel(e.slug)}
                >
                  <span className={'rec-dot ' + e.state} aria-hidden="true" />
                  <span className="rec-n">{MUSCLE_NAME[e.slug]}</span>
                  <span className="rec-t">{fmtRecoveryShort(e.ms)}</span>
                  <span className="rec-at">{fmtReadyAt(e.at, now)}</span>
                </button>
              ))}
            </div>
          )}
          {sel && (
            <div
              className="fdetail"
              style={{ borderTop: 'var(--hair) solid var(--sep)', marginTop: 4, paddingTop: 10 }}
            >
              <div className={'fname ' + stylex.props(styles.fname).className}>
                <b>{MUSCLE_NAME[sel]}</b>
              </div>
              <FatigueBar value={selFatigue} />
              {selRecovery.toRecoveringMs != null && (
                <div className="small dim" style={{ marginTop: 6 }}>
                  {`Recovering ${fmtRecoveryIn(selRecovery.toRecoveringMs)}`}
                </div>
              )}
              {selRecovery.toReadyMs != null && (
                <div className="small dim">
                  {`Ready ${fmtRecoveryIn(selRecovery.toReadyMs)}`} ({fmtReadyAt(now + selRecovery.toReadyMs, now)})
                </div>
              )}
            </div>
          )}
        </>
      ) : (
        <>
          <BodyMap
            className="tappable hm-strength"
            load={strength}
            thresholds={STRENGTH_LEVELS}
            body={S.body}
            selected={sel}
            onMuscle={toggleSel}
          />
          <StrengthLegend />
          <div className="muted small" style={{ marginTop: 10 }}>
            Strength shows retained muscle strength. Train again to reset it.
          </div>
          {sel && (
            <>
              <h4 className="sec" style={{ marginTop: 14 }}>
                Exercises · {MUSCLE_NAME[sel]}
              </h4>
              {/* A row quotes the exercise's estimated 1RM, so a tap opens the exercise history
            sheet: the curve behind that number plus the last sessions set by set. */}
              {muscleExercises.length ? (
                <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className}>
                  {muscleExercises.map((row) => (
                    <BarRow
                      key={row.id}
                      className="sbar-2l"
                      fill={Math.round(row.decay * 100) / 100}
                      label={
                        <>
                          <span className={'sbar-l1 ' + stylex.props(componentStyles.sbarL1).className}>
                            <span className={EXIDX[row.id] ? exerciseNameClass(EXIDX[row.id]) : undefined}>
                              {row.name}
                            </span>
                            <span className={'sbar-tag ' + stylex.props(styles.sbarTag).className}>
                              {row.primary === sel ? 'primary' : 'secondary'}
                            </span>
                          </span>
                          <span className={'sbar-l2 ' + stylex.props(styles.sbarL2).className}>
                            Est. 1RM: {fmtNum(row.est)} {S.unit} · {fmtDate(row.estDate, true)}
                          </span>
                        </>
                      }
                      value={
                        <>
                          <b>
                            {fmtNum(row.current)} {S.unit}
                          </b>
                          <span className={'sbar-of ' + stylex.props(styles.sbarOf).className}>
                            {' '}
                            · {Math.round(row.decay * 100)}%
                          </span>
                        </>
                      }
                      onClick={() => exerciseHistorySheet(row.id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="muted small">No exercises with an estimated 1RM yet.</div>
              )}
            </>
          )}
          {!sel && (
            <div className="muted small" style={{ marginTop: 10 }}>
              Tap a muscle to see its exercises.
            </div>
          )}
          {/* Detrained muscles: the bar is retained strength, the value says how long ago the muscle
          was last trained, with its sets in the last 90 days when there are any. */}
          {detrainedRows(strength, workouts, now, strengthHint)}
        </>
      )}
    </div>
  )
}

function detrainedRows(
  strength: Record<string, number>,
  workouts: readonly Workout[],
  now: number,
  strengthHint: (slug: string) => string,
) {
  const { worked } = rankOf(strength)
  const detrained = worked.filter((slug) => (strength[slug] ?? 0) < 1)
  if (!detrained.length) return null
  const vol90 = loadOfWorkouts(
    workouts.filter((w) => workoutAt(w) > now - 90 * 86400000),
    null,
  )
  return (
    <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className} style={{ marginTop: 8 }}>
      {detrained.map((slug) => {
        const sets90 = round1(vol90[slug])
        return (
          <BarRow
            key={slug}
            className={sets90 ? 'sbar-2l' : ''}
            fill={strength[slug]}
            label={MUSCLE_NAME[slug]}
            value={
              <>
                {sets90 ? <b>{`${fmtNum(sets90)} sets`}</b> : strengthHint(slug)}
                {sets90 ? (
                  <span className={'sbar-l2 ' + stylex.props(styles.sbarL2).className}>{strengthHint(slug)}</span>
                ) : null}
              </>
            }
          />
        )
      })}
    </div>
  )
}

// How hard the training was: the half of the picture a volume chart cannot show. Everything
// is computed in RIR (lib/effort.js) and converted to whichever scale this profile reads.
// Every number carries how much of the training it speaks for: rating is optional and off by
// default, so a partly rated history is the normal case, and an average without its
// denominator would quietly speak for sets that were never rated.
// The bins of the stacked bar, hardest first, as one ordered ramp of the effort colour: the
// harder the set, the more ink (dataviz: ordered categories take one hue, light to dark). Steps of
// opacity on the one ink, so the ramp needs no colour-mix fallback. Sets past the hard line are
// grey, as their bars were.
const EFFORT_RAMP = [1, 0.72, 0.5, 0.34]
function EffortCard({ S }: { S: ProfileState }) {
  const [win, setWin] = useState(90)
  const kind = displayScale(S)
  const hd = scaleName(kind)
  // Every set without a logged rating is estimated (the same precedence fatigue scoring uses:
  // logged effort first, Epley-inverse estimate against the 90-day anchor second), so the
  // average always speaks for the whole training, not just the rated subset. Estimates never
  // override a real rating, so a fully rated window still reads exactly its logged numbers.
  const opts = useMemo(() => ({ unit: S.unit, bodyweightKg: profileBodyweightKg(S) }), [S.unit, S.bodyweight])
  const anchors = useMemo(() => anchorsByWorkout(S.workouts, opts), [S.workouts, opts])
  // The summary, the weekly curve and the histogram each walk the same sets; a set's reading
  // depends only on the anchors and options, so it is worked out once per set, not three times.
  const resolve = useMemo(() => {
    const seen = new WeakMap<SetRow, ReturnType<typeof resolveSetRir>>()
    return (s: SetRow, w: Workout, e: WorkoutEntry) => {
      if (seen.has(s)) return seen.get(s)
      const r = resolveSetRir(s, s, e, w, anchors.get(w), opts)
      seen.set(s, r)
      return r
    }
  }, [anchors, opts])
  const sum = effortSummary(S, win, resolve)
  const weeks = effortWeeks(S, win, resolve)
  const hist = effortHistogram(S, win, resolve)
  const estimated = sum.est > 0
  // The week's set count rides along in the tooltip, because the pair is the reading:
  // volume up with effort up is fatigue piling up, volume up with effort flat is adaptation.
  const pts: ChartPoint[] = weeks.map((w) => ({ t: w.t, y: toScale(kind, w.rir) ?? 0, note: `${w.sets} sets` }))
  // Bins run hardest-first in both scales: RIR 0 and RPE 10 are the same set.
  const binLabel = (b: { rir: number; tail: boolean }) =>
    kind === 'rpe' ? (b.tail ? '≤ 6' : String(10 - b.rir)) : b.tail ? b.rir + '+' : String(b.rir)
  const parts = hist.map((b, i) =>
    b.rir <= HARD_RIR
      ? {
          key: String(b.rir),
          label: hd + ' ' + binLabel(b),
          n: b.n,
          share: b.pct || 0,
          color: 'var(--gold-ink)',
          opacity: EFFORT_RAMP[Math.min(i, 3)],
        }
      : { key: String(b.rir), label: hd + ' ' + binLabel(b), n: b.n, share: b.pct || 0, color: 'var(--label-3)' },
  )

  return (
    <div className="card effort-card">
      <h2>
        Effort{' '}
        <span className="dim">
          · how close to failure
          {estimated ? ' · ' + 'estimated' : ''}
        </span>
      </h2>
      <Segmented
        className="seg-range"
        of="Effort"
        value={win}
        onChange={setWin}
        options={[
          { value: 30, label: '30d' },
          { value: 90, label: '90d' },
          { value: 365, label: '1Y' },
          { value: 0, label: 'All' },
        ]}
      />
      {sum.rated === 0 && sum.est === 0 ? (
        <div className="muted small">No rated sets in this period.</div>
      ) : (
        <>
          {/* One figure leads (the average); the share of hard sets is its sentence, in ink, not a
          second headline in yellow competing with it. */}
          <div className={'effort-head ' + stylex.props(styles.effortHead).className}>
            <span className={'stat-v ' + stylex.props(styles.statV).className}>
              {sum.avg == null ? '–' : fmtNum(toScale(kind, sum.avg) ?? 0) + ' ' + hd}
            </span>
            <span className="small dim">average effort</span>
          </div>
          <div className="small effort-sub">
            {sum.hardPct != null && (
              <>
                <b>{Math.round(sum.hardPct * 100)}%</b> {`at ${hd} ${fmtNum(toScale(kind, HARD_RIR) ?? 0)} or harder`}{' '}
                ·{' '}
              </>
            )}
            <span className="dim">
              {estimated
                ? `${sum.rated} rated · ${sum.est} estimated of ${sum.done} sets`
                : `${sum.rated} of ${sum.done} finished sets rated`}
            </span>
          </div>
          {effortOf(S) === 'none' && (
            <div className="small effort-off">
              Effort per set is off. Turn it on in Settings → Workout to keep rating.
            </div>
          )}
          {pts.length > 1 && (
            <>
              <h4 className="sec">Week by week</h4>
              {/* Harder is up on either scale, and the axis says so in words: an RIR axis counts down
            as the sets get harder, so its 0 sits at the top. */}
              <div className="chart">
                <LineChart
                  points={pts}
                  h={140}
                  unit={hd}
                  color="var(--gold-ink)"
                  invert={kind === 'rir'}
                  yHint={{ hi: 'Harder' }}
                  tickPrefix={hd + ' '}
                />
              </div>
            </>
          )}
          <h4 className="sec">Where the sets land</h4>
          <StackBar
            parts={parts}
            ariaLabel="Where the sets land"
            fmtValue={(p) => (p.n ? p.n + ' · ' + Math.round(p.share * 100) + '%' : '–')}
          />
          <div className="small dim effort-foot">
            Most working sets belong close to failure, not at it. Half at the floor and half at the top still average
            out to a healthy-looking middle.
          </div>
        </>
      )}
    </div>
  )
}

// How long each exercise takes, on average a session, from when its sets were ticked
// (lib/exercise-time.js): the rest before a set and the setup count, so it is what an exercise
// costs in a workout. Only workouts with tick times count; imported history has none.
const TIME_ROWS = 6
export function ExerciseTimeCard({ S }: { S: AppState }) {
  const [win, setWin] = useState(90)
  const [all, setAll] = useState(false)
  const rows = useMemo(() => exerciseTimeRows(S.workouts, rangeStart(win)), [S.workouts, win])
  const shown = all ? rows : rows.slice(0, TIME_ROWS)
  const max = rows[0]?.avg ?? 0
  const nameOf = (id: string) => {
    const ex = EXIDX[id]
    return ex ? exerciseNameFor(ex) : id
  }
  return (
    <div className="card" data-exercise-time>
      <h2>
        Time per exercise <span className="dim">· Average time a session, counted from when its sets were ticked.</span>
      </h2>
      <Segmented
        className="seg-range"
        of="Time per exercise"
        value={win}
        onChange={(v) => {
          setWin(v)
          setAll(false)
        }}
        options={rangeOptions()}
      />
      {rows.length ? (
        <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className}>
          {shown.map((r) => (
            <BarRow
              key={r.id}
              fill={max ? r.avg / max : 0}
              label={nameOf(r.id ?? '')}
              labelClass={exerciseNameClass(r.id ? EXIDX[r.id] : undefined)}
              value={fmtDur(Math.max(r.avg, 60000))}
              onClick={() => exerciseHistorySheet(r.id ?? '')}
            />
          ))}
        </div>
      ) : (
        <div className="muted small">No timed sets in this period.</div>
      )}
      {rows.length > TIME_ROWS && (
        <Button
          className="sbar-more"
          trailingIcon={all ? 'chevronUp' : 'chevronDown'}
          aria-expanded={all}
          aria-label={nameIn('Time per exercise', all ? 'Show less' : 'Show more')}
          onClick={() => setAll((v) => !v)}
        >
          {all ? 'Show less' : 'Show more'}
        </Button>
      )}
    </div>
  )
}

// The sticky index over Stats (redesign 1.4.5, P5): Overview, Body, Lifts and, when there is any,
// Effort. A tap scrolls to that part and puts it in the address (#/stats?section=lifts, so the
// part can be linked and comes back on reload); scrolling moves the highlight along. The address
// is rewritten with replaceState, not a router navigation, so the app's own scroll restore for a
// route change never fights the scroll the tap just started.
const sectionOfHash = () =>
  (/[?&]section=([a-z]+)/.exec(typeof window === 'undefined' ? '' : window.location.hash || '') || [])[1] || ''
/** One part of Stats the index jumps to. */
export interface StatsSection {
  value: string
  label: string
}

export function StatsIndex({ sections }: { sections: StatsSection[] }) {
  const asked = sectionOfHash()
  const [cur, setCur] = useState(sections.some((x) => x.value === asked) ? asked : 'overview')
  const quietUntil = useRef(0) // the scroll a tap started is not the reader's: hold the spy
  const go = (v: string, smooth = true) => {
    setCur(v)
    quietUntil.current = Date.now() + 900
    const behavior = smooth ? 'smooth' : 'auto'
    // The same way up as the back-to-top button: a glide WebKit drops is finished as a jump.
    if (v === 'overview') {
      if (smooth) scrollToTop()
      else window.scrollTo?.({ top: 0, behavior })
    } else document.getElementById('stats-' + v)?.scrollIntoView?.({ block: 'start', behavior })
    try {
      const base = (window.location.hash || '#/stats').split('?')[0]
      window.history.replaceState(window.history.state, '', base + (v === 'overview' ? '' : '?section=' + v))
    } catch {
      /* a sandboxed frame: the scroll is what matters */
    }
  }
  useEffect(() => {
    if (!asked || asked === 'overview' || !sections.some((x) => x.value === asked)) return
    // Once now, and once more when the cards above have drawn their charts and grown: the first
    // jump alone landed a screen short. Not again if the reader has started scrolling by then.
    const frame = window.requestAnimationFrame(() => go(asked, false))
    let moved = false
    const mark = () => {
      moved = true
    }
    window.addEventListener('touchstart', mark, { passive: true, once: true })
    window.addEventListener('wheel', mark, { passive: true, once: true })
    const settle = window.setTimeout(() => {
      if (!moved) go(asked, false)
    }, 450)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(settle)
      window.removeEventListener('touchstart', mark)
      window.removeEventListener('wheel', mark)
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let raf = 0
    const spy = () => {
      raf = 0
      if (Date.now() < quietUntil.current) return
      // A sheet pins the body (Modals.tsx): scrollY is 0 and the page as tall as the screen, which
      // read as "at the very bottom" and moved the highlight to Effort behind every sheet opened
      // from Stats (Ranges, About you). The pinned page has not moved; leave the highlight.
      if (document.body.style.position === 'fixed') return
      const bar = document.querySelector('.stats-index')
      const line = (bar ? bar.getBoundingClientRect().bottom : 0) + 24
      let on = 'overview'
      for (const x of sections) {
        const el = document.getElementById('stats-' + x.value)
        if (el && el.getBoundingClientRect().top <= line) on = x.value
      }
      // the last part may be too short to reach the line: at the very bottom it is the one read
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2)
        on = sections[sections.length - 1]?.value ?? on
      setCur((c) => (c === on ? c : on))
    }
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(spy)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (raf) window.cancelAnimationFrame(raf)
    }
  }, [sections.length]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <nav className="stats-index" aria-label="Stats">
      <Segmented className="stats-index-seg" value={cur} onChange={(v) => go(v)} options={sections} />
    </nav>
  )
}

export default function Stats() {
  const nav = useNavigate()
  // Exercises kept out of progression are kept out of the statistics too (lib/counted-log.js).
  const S = countedS(useStore((s) => s.S))
  const photoUser = useStore((s) => s.user)
  const photoConfig = useStore((s) => s.config)
  const [range, setRange] = useState(90)
  // Plan's "Weekly muscle volume" row lands here (/stats?focus=weekly-volume): the Muscles card
  // opens on Planned and scrolls into view. The router is a HashRouter, so the query sits in the
  // hash; the scroll waits a frame for the page's own scroll-to-top on navigation to happen first.
  const [planFocus] = useState(() =>
    /[?&]focus=weekly-volume\b/.test(typeof window === 'undefined' ? '' : window.location.hash || ''),
  )
  useEffect(() => {
    if (!planFocus) return
    const frame = window.requestAnimationFrame(() =>
      document.getElementById('weekly-volume')?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }),
    )
    return () => window.cancelAnimationFrame(frame)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [exId, setExId] = useState<string | null>(null)
  const [exMetric, setExMetric] = useState('top')
  // What the Body weight view measures the lift by: 'e1rm' (default) or the heaviest set.
  const [relBasis, setRelBasis] = useState('e1rm')
  // Exercise progress over a date range (issue #511), All by default. Only the chart follows it:
  // "Best:" and the recent sessions under it stay all-time.
  const [exRange, setExRange] = useState(0)
  const exFrom = useMemo(() => rangeStart(exRange), [exRange])
  const inExRange = (p: { t: number }) => p.t >= exFrom
  const now = Date.now()
  const kind = displayScale(S)
  const hd = scaleName(kind)
  // Settings → Modules (lib/modules.js): a module switched off takes its parts of Stats with it.
  const on = (id: ModuleId) => isOn(S, id)
  const effortOn = on('effort'),
    bodyOn = on('body'),
    motivationOn = on('motivation')

  const bwPts = S.bodyweight
    .filter((b) => range === 0 || weighInAt(b) > now - range * 86400000)
    .map((b) => ({ t: weighInAt(b), y: b.w, d: b.d }))
  const bw30 = S.bodyweight.filter((b) => weighInAt(b) > now - 30 * 86400000)
  const bw30First = bw30[0],
    bw30Last = bw30[bw30.length - 1]
  const bwDelta30 = bw30.length > 1 && bw30First && bw30Last ? bw30Last.w - bw30First.w : null
  const workouts = S.workouts
  const monthW = workouts.filter((w) => workoutDay(w)?.slice(0, 7) === todayISO().slice(0, 7)).length
  const lifetime = lifetimeVolume(S)
  const totals = useMemo(() => lifetimeTotals(S), [S.workouts]) // eslint-disable-line react-hooks/exhaustive-deps
  const likeness = likenessOf(S.unit === 'lb' ? lifetime * LB_KG : lifetime)
  // The streak with its best run, freezes and badges (lib/streak.js).
  const streak = streakInfo(S)

  // Dumbbell weights are read in each exercise's current meaning (lib/dumbbells.js), so the
  // chart and its best compare like with like across a switch between per bell and total.
  const meantIn: Record<string, ReturnType<typeof currentDbLoad>> = {}
  const metricDataOf = (workout: Workout, id: string) => {
    const entries = metricEntriesForExercise(workoutAs(workout, id, (meantIn[id] ??= currentDbLoad(S, id))), id)
    const mode = entries.at(-1)?.mode || null
    const sameMode = entries.filter((item) => item.mode === mode)
    const best =
      mode === 'reps'
        ? sameMode.reduce((value, item) => {
            const candidate = bestWeightForEntry(item.entry)
            if (!(candidate > 0)) return value
            return value > 0 ? betterWeight(id, value, candidate) : candidate
          }, 0)
        : 0
    return { mode, entries: sameMode, rows: sameMode.flatMap((item) => item.rows), best }
  }
  const entryOf = (id: string) => workouts.flatMap((w) => w.entries || []).find((e) => e.id === id)
  const listOf = (value: unknown): unknown[] =>
    Array.isArray(value) ? value : value == null || value === '' ? [] : [value]
  const firstAvailable = (...values: unknown[]) => {
    for (const value of values) {
      const list = listOf(value)
      if (list.length) return list
    }
    return []
  }
  const nameOf = (id: string) => {
    const known = EXIDX[id]
    if (known) return exerciseNameFor(known)
    const entry = entryOf(id)
    return entry?.muscleSnapshot?.n || entry?.n || id
  }
  const matcherOf = (id: string) => {
    const known = EXIDX[id]
    if (known) return known
    const entry = entryOf(id)
    const snapshot = entry?.muscleSnapshot || {}
    // Older entries and snapshots carry muscle facts under other names; read them as found.
    const primaries = firstAvailable(snapshot.primaries, fieldOf(entry, 'primaries'))
    const secondaries = firstAvailable(
      snapshot.sm,
      snapshot.secondaries,
      fieldOf(snapshot, 'muscleGroups'),
      fieldOf(entry, 'sm'),
      fieldOf(entry, 'secondaries'),
      fieldOf(entry, 'muscleGroups'),
    )
    return {
      n: snapshot.n || entry?.n || id,
      bp: textOf(snapshot.bp || fieldOf(entry, 'bp')),
      tg: textOf(primaries[0] || snapshot.tg || fieldOf(entry, 'tg')),
      sm: secondaries.map(String),
      eq: textOf(fieldOf(snapshot, 'eq') || fieldOf(entry, 'eq')),
      desc: textOf(fieldOf(snapshot, 'desc') || fieldOf(entry, 'desc')),
    }
  }
  // Cardio is charted and ranked in the profile's speed unit; the sets keep km/h (lib/speed.js).
  const speedUnit = speedUnitOf(S)
  const currentOf = (id: string): { mx: number; unit: string; shown?: number } => {
    for (let i = workouts.length - 1; i >= 0; i--) {
      const w = workouts[i]
      if (!w) continue
      const data = metricDataOf(w, id)
      if (!data.mode) continue
      const mode = data.mode
      const rows = data.rows
      const mx =
        mode === 'reps'
          ? data.best
          : Math.max(
              0,
              ...rows.map((s) =>
                mode === 'cardio'
                  ? toSpeed(s.speed || 0, speedUnit)
                  : mode === 'time'
                    ? s.sec || 0
                    : mode === 'distance'
                      ? s.m || 0
                      : s.w || 0,
              ),
            )
      if (mx > 0)
        return mode === 'cardio' || mode === 'time' || mode === 'distance'
          ? { mx, unit: mode === 'cardio' ? speedLabel(speedUnit) : mode === 'distance' ? 'm' : 's' }
          : // Sorted by the stored weight, labelled in the exercise's own unit (#657).
            { mx, shown: shownWeight(S, id, mx), unit: exUnitOf(S, id) }
      // Unloaded reps work still has a current figure — its rep count. Without this the whole
      // picker label went blank and the exercise sorted to the bottom as if it had no history.
      if (mode === 'reps') {
        const reps = Math.max(0, ...rows.map(completedRepsOf))
        if (reps > 0) return { mx: reps, unit: 'reps' }
      }
    }
    return { mx: 0, unit: S.unit }
  }
  const exHist = [...new Set(workouts.flatMap((w) => (w.entries || []).map((e) => e.id)))].filter(
    (id): id is string => !!id && (!!EXIDX[id] || nameOf(id) !== id),
  )
  const exCurrent = Object.fromEntries(exHist.map((id) => [id, currentOf(id)]))
  exHist.sort((a, b) => (exCurrent[b]?.mx ?? 0) - (exCurrent[a]?.mx ?? 0) || nameOf(a).localeCompare(nameOf(b)))
  const curEx = exId && exHist.includes(exId) ? exId : exHist[0] || null
  const exOptionLabel = (id: string) => {
    const known = EXIDX[id]
    const cur = exCurrent[id]
    return (
      (known ? exerciseNameText(known) : nameOf(id)) +
      (cur?.mx ? ' · ' + fmtNum(cur.shown ?? cur.mx) + ' ' + cur.unit : '')
    )
  }
  // A completed reps work row is authoritative for strength metrics, even when the parent
  // target also contains timed/cardio work. Entries without reps rows use their selected mode.
  // The chosen exercise is charted in its own weight unit when it has one (#657, lib/ex-unit.js):
  // its history read as it sees it. The tiles and totals above stay in the profile's unit.
  const XS = exView(S, curEx)
  const xw = XS.workouts || []
  const curMode = curEx
    ? (() => {
        for (let i = xw.length - 1; i >= 0; i--) {
          const w = xw[i]
          if (!w) continue
          const data = metricDataOf(w, curEx)
          if (data.mode) return data.mode
          const entries = entriesForExercise(w, curEx)
          for (let j = entries.length - 1; j >= 0; j--) {
            const mode = metricModeForEntry(entries[j])
            if (mode) return mode
          }
        }
        return modeOf({ id: curEx })
      })()
    : 'reps'
  const curCardio = curMode === 'cardio'
  const curTimed = curMode === 'time'
  // A pull-up or a push-up carries no weight, so its "best weight" is 0 — and dropping every
  // zero point left the card reading "No data yet" for exercises with a full history behind
  // them (issue #5). When nothing in an exercise's history was ever loaded, the progress IS
  // the rep count, so plot that. Add a weighted set later and it switches back to weight on
  // its own, which is also the honest reading: that is when load became the thing improving.
  const repsOnly =
    curEx &&
    curMode === 'reps' &&
    !xw.some((w) => entriesForExercise(w, curEx).some((en) => bestWeightForEntry(en) > 0))
  const metric = (s: SetRow) => (curCardio ? toSpeed(s.speed || 0, speedUnit) : curTimed ? s.sec || 0 : s.w || 0)
  const exUnit = curCardio ? speedLabel(speedUnit) : curTimed ? 's' : repsOnly ? 'reps' : XS.unit
  let exPts: ExPoint[] = [],
    exList: ExPoint[] = [],
    exBest = 0
  if (curEx) {
    xw.forEach((w) => {
      const data = metricDataOf(w, curEx)
      if (data.mode === curMode) {
        const doneSets = data.rows
        const representative = data.entries.at(-1)?.entry
        const mx =
          curMode === 'reps'
            ? repsOnly
              ? Math.max(0, ...doneSets.map(completedRepsOf))
              : data.best
            : Math.max(0, ...doneSets.map(metric))
        if (mx > 0) {
          exPts.push({ t: Number(w.start), y: mx, d: w.d, sets: doneSets, target: representative?.target })
          // Weighted work on an assistance machine reads the other way: the smallest load is the
          // best (issue #232). Reps, duration and speed are always "more is better".
          const better = curMode === 'reps' && !repsOnly ? betterWeight(curEx, exBest || mx, mx) : Math.max(exBest, mx)
          exBest = exBest > 0 ? better : mx
        }
      }
    })
    exList = exPts.slice(-5).reverse()
  }
  // Estimated 1RM (issue #18) — only reps-mode training produces one, so cardio and timed
  // work simply have no points and the toggle stays hidden.
  // Both memoised on the same inputs, and it has to start at e1rmSeries: LineChart clears its
  // hover whenever `points` changes identity, so a chart array rebuilt on every render made the
  // tooltip vanish under your finger the moment anything else on this screen re-rendered.
  // Memoising only the .map() would not have helped — its dependency was itself rebuilt each time.
  const e1Pts = useMemo(() => (curEx && curMode === 'reps' ? e1rmSeries(XS, curEx) : []), [XS, curEx, curMode])
  const e1ChartPts = useMemo(
    () => e1Pts.filter((p) => p.t >= exFrom).map((p) => ({ t: p.t, y: p.y, d: p.d })),
    [e1Pts, exFrom],
  )
  const e1Best = curEx && curMode === 'reps' ? best1RM(XS, curEx) : null
  const showE1 = e1Pts.length > 0
  // Effort on this exercise, per session. It rides on the top-set curve as well as having a
  // curve of its own, because the two only mean something together: the same weight moved
  // with more left in the tank is progress a weight-only chart draws as a flat line.
  const exRir = exPts.map((p) => avgRir(p.sets))
  const showEff = effortOn && exRir.filter((v) => v != null).length >= 3
  const effPts: ChartPoint[] = exPts.flatMap((p, i) => {
    const y = toScale(kind, exRir[i])
    return y == null || !inExRange(p) ? [] : [{ t: p.t, y, d: p.d }]
  })
  // Pyramid sets' Max sets: the most reps in one, per workout — the point of a Max set is seeing
  // that number climb, which the top-set weight line does not show.
  const maxPts = useMemo(
    () =>
      curEx && curMode === 'reps'
        ? maxRepsSeries(xw, curEx).map((p) => ({
            t: p.t,
            y: p.y,
            d: p.d,
            note: p.w > 0 ? fmtNum(p.w) + ' ' + XS.unit : undefined,
          }))
        : [],
    [xw, curEx, curMode, XS.unit],
  )
  const showMax = maxPts.length > 0
  const maxBest = showMax ? Math.max(...maxPts.map((p) => p.y)) : 0
  const maxChartPts = useMemo(
    () => maxPts.flatMap((p) => (p.t != null && p.t >= exFrom ? [{ ...p, t: p.t }] : [])),
    [maxPts, exFrom],
  )
  // Per set (issue #145): one line per set number, to see which set you drop off on — often not
  // the last. Offered once two sessions are logged and one of them has two sets or more.
  // Memoised like e1Pts: LineChart drops its hover whenever `points` changes identity.
  // Loaded work is drawn as each set's estimated 1RM, so straight sets at one weight still part
  // where reps were lost. Reps instead for unloaded work, an assistance machine (where a 1RM
  // reads backwards), or a history of sets all past the estimate's rep cap.
  const oneRmFormula = formulaOf(S)
  const perSet = useMemo(() => {
    if (!curEx || curMode !== 'reps') return null
    const usable = (list: readonly PerSetSession[]) => list.length >= 2 && list.some((s) => s.sets.length >= 2)
    let metric = repsOnly || isAssisted(curEx) ? 'reps' : 'e1rm'
    let sessions = perSetSessions(xw, curEx, { metric, formula: oneRmFormula })
    if (metric === 'e1rm' && !usable(sessions)) sessions = perSetSessions(xw, curEx, { metric: (metric = 'reps') })
    if (!usable(sessions)) return null
    const { lines, hidden } = perSetLines(sessions)
    const shown = new Set(lines.map((l) => l.n))
    return {
      series: lines.map((l) => ({ n: l.n, points: l.points, color: SET_COLORS[l.n - 1] ?? 'var(--label-2)' })),
      anchors: sessions.map((s) => ({
        t: s.t,
        d: s.d,
        y: Math.max(...s.sets.map((x) => x.y)),
        note: s.sets
          .filter((x) => shown.has(x.n))
          .map((x) => x.n + ': ' + (repsOnly ? x.r : fmtNum(x.w) + '×' + x.r))
          .join(' · '),
      })),
      ns: lines.map((l) => l.n),
      hidden,
      metric,
      drop: dropOffSet(sessions),
    }
  }, [xw, curEx, curMode, repsOnly, oneRmFormula])
  // The same sessions cut to the range; a set number with nothing left in it drops out of the legend.
  const perSetChart = useMemo(() => {
    if (!perSet) return null
    const series = perSet.series
      .map((s) => ({ ...s, points: s.points.filter((p) => p.t >= exFrom) }))
      .filter((s) => s.points.length)
    return { anchors: perSet.anchors.filter((p) => p.t >= exFrom), series, ns: series.map((s) => s.n) }
  }, [perSet, exFrom])
  // Progress against body weight: the lift's effective load (body weight included for bodyweight
  // and assisted work) as a share of the body weight at the time, so it only rises when you got
  // stronger for your size. Both bases are memoised on the same inputs as e1Pts, for the same reason.
  // On a top-set basis a bare bodyweight exercise is a flat 100%, so that basis is only offered
  // when it actually varies.
  const relE1 = useMemo(
    () => (curEx && curMode === 'reps' ? relativeSeries(XS, curEx, { basis: 'e1rm' }) : []),
    [XS, curEx, curMode],
  )
  const relTop = useMemo(
    () => (curEx && curMode === 'reps' ? relativeSeries(XS, curEx, { basis: 'top' }) : []),
    [XS, curEx, curMode],
  )
  const canRelE1 = relE1.length >= 2 && !relE1.some((p) => p.assisted)
  const canRelTop = relTop.length >= 2 && relTop.some((p) => Math.abs(p.y - (relTop[0]?.y ?? p.y)) > 1e-9)
  const relUsed = relBasis === 'top' ? (canRelTop ? 'top' : 'e1rm') : canRelE1 ? 'e1rm' : 'top'
  const relPts = relUsed === 'top' ? relTop : relE1
  const relChartPts = useMemo(
    () =>
      relPts
        .filter((p) => p.t >= exFrom)
        .map((p) => ({
          t: p.t,
          y: p.y * 100,
          d: p.d,
          note:
            (relUsed === 'e1rm' ? 'Est. 1RM' + ' ' : '') +
            fmtNum(p.load) +
            ' ' +
            XS.unit +
            ' @ ' +
            fmtNum(p.bw) +
            ' ' +
            XS.unit,
        })),
    [relPts, relUsed, exFrom, XS.unit],
  )
  const showRel = canRelE1 || canRelTop
  const onRel = showRel && exMetric === 'bodyweight'
  const onSets = !!perSet && exMetric === 'sets'
  const onE1 = showE1 && exMetric === 'e1rm'
  const onEff = showEff && exMetric === 'effort'
  const onMax = showMax && exMetric === 'max'
  const topPts: ChartPoint[] = exPts
    .map((p, i) => {
      const rir = exRir[i]
      return {
        t: p.t,
        y: p.y,
        d: p.d,
        // 0 RIR (nothing left) is a full dot, 4+ a faint one; unrated sessions keep the plain line.
        m: rir == null ? null : 1 - Math.min(4, Math.max(0, rir)) / 4,
        note: rir == null ? undefined : hd + ' ' + fmtNum(toScale(kind, rir) ?? 0),
      }
    })
    .filter(inExRange)
  const chartPts: ChartPoint[] = onSets
    ? (perSetChart?.anchors ?? [])
    : onRel
      ? relChartPts
      : onMax
        ? maxChartPts
        : onEff
          ? effPts
          : onE1
            ? e1ChartPts
            : topPts
  // A line needs two workouts. A range that holds fewer says so, instead of a lone dot or an empty box.
  const rangeTooShort = exRange !== 0 && chartPts.length < 2
  // The chart menu (stats redesign): the metrics were a segmented control of five or six options
  // that ran past the card ("Bod…") with a second one under it for the body weight basis. Now it is
  // one row that opens a sheet, and the basis is two entries of the same list.
  const relBoth = canRelE1 && canRelTop
  const exOpts = [{ value: 'top', label: 'Top set' }]
  if (perSet) exOpts.push({ value: 'sets', label: 'Per set' })
  if (showE1) exOpts.push({ value: 'e1rm', label: 'Est. 1RM' })
  if (showEff) exOpts.push({ value: 'effort', label: 'Effort' })
  if (showMax) exOpts.push({ value: 'max', label: 'Max reps' })
  if (relBoth)
    exOpts.push(
      { value: 'bw-e1rm', label: 'Bodyweight' + ' · ' + 'Est. 1RM' },
      { value: 'bw-top', label: 'Bodyweight' + ' · ' + 'Top set' },
    )
  else if (showRel) exOpts.push({ value: 'bodyweight', label: 'Bodyweight' })
  const exMetricValue = onRel
    ? relBoth
      ? 'bw-' + relUsed
      : 'bodyweight'
    : onMax
      ? 'max'
      : onEff
        ? 'effort'
        : onE1
          ? 'e1rm'
          : onSets
            ? 'sets'
            : 'top'
  const pickMetric = (v: string) => {
    if (v.startsWith('bw-')) {
      setRelBasis(v.slice(3))
      setExMetric('bodyweight')
    } else setExMetric(v)
  }
  // The table under the chart: one row a day, its top set, effort as a small tag beside it
  // instead of "(RIR 3)" after every set (it wrapped on every row). The whole session is a tap
  // away in the exercise's history sheet.
  const strip = (s: SetRow): SetRow => ({
    ...s,
    rir: undefined,
    rpe: undefined,
    sides: s.sides
      ? { L: { ...s.sides.L, rir: undefined, rpe: undefined }, R: { ...s.sides.R, rir: undefined, rpe: undefined } }
      : s.sides,
  })
  const topSetOf = (sets: SetRow[]) => {
    let best: SetRow | null = null,
      bv = 0
    for (const s of sets) {
      const v = curMode === 'reps' ? (repsOnly ? completedRepsOf(s) : s.w || 0) : metric(s)
      if (!(v > 0)) continue
      // Heavier wins; an assistance machine's lighter load wins (betterWeight, #232); on a tie
      // the set with more reps.
      const wins = !best
        ? true
        : v === bv
          ? completedRepsOf(s) > completedRepsOf(best)
          : curMode === 'reps' && !repsOnly
            ? betterWeight(curEx ?? '', bv, v) === v
            : v > bv
      if (wins) {
        best = s
        bv = v
      }
    }
    return best || sets[0] || null
  }

  const effortCard = effortOn && (hasEffort(S) || hasEstimableEffort(S))
  const timeCard = workouts.some((w) => entryTimes(w).length)
  // With Effort off the time per exercise moves to the end of Lifts, so no part is a lone card.
  const hasEffortSect = effortCard || (effortOn && timeCard)
  const sections = [
    { value: 'overview', label: 'Overview' },
    ...(bodyOn ? [{ value: 'body', label: 'Body' }] : []),
    { value: 'lifts', label: 'Lifts' },
    ...(hasEffortSect ? [{ value: 'effort', label: 'Effort' }] : []),
  ]
  const recent = [...workouts].reverse().slice(0, RECENT_ROWS)
  const wrapped = motivationOn ? wrappedYears(S).slice(0, 4) : []
  // Your month (v1.4.5): last month's story once it is over, this month's so far before that.
  const storyMonth = motivationOn ? offeredMonth(S, todayISO()) : null
  const thisYear = new Date().getFullYear()
  const exLegend = onSets && !rangeTooShort && !!perSetChart && perSetChart.ns.length > 0
  // The pages behind Stats as one grouped list (stats redesign): they were four cards with a
  // paragraph and an Open button each, dressed as content. Under Body, where two of them live;
  // with the Body module off, at the end of Lifts, without the two that are Body's.
  const linkRows = [
    bodyOn && (
      <Row
        key="m"
        title="Body measurements"
        accessory="chevron"
        tour="stats-measure"
        className="stats-link"
        value={S.measurements?.length ? fmtDate(S.measurements[S.measurements.length - 1]?.d, true) : null}
        onClick={() => nav('/measurements')}
      />
    ),
    // Also before the first workout wherever a photo can be filed under a day: else the gallery,
    // and its camera, could not be reached to add the very first one.
    bodyOn && (workouts.length > 0 || dayPhotosOf(S).length > 0 || serverTakesDayPhotos(photoUser, photoConfig)) && (
      <Row
        key="p"
        title="Progress photos"
        accessory="chevron"
        className="stats-link"
        onClick={() => nav('/progress-photos')}
      />
    ),
    workouts.length > 0 && (
      <Row
        key="b"
        title="Structural balance"
        subtitle="See which lift is holding back the rest."
        accessory="chevron"
        className="stats-link"
        onClick={() => nav('/structural-balance')}
      />
    ),
    // Every note in one feed (views/Journal.jsx): workouts, sets, exercises, check-ins, days off.
    <Row
      key="j"
      title="Journal"
      subtitle="Every note you wrote, in one place."
      accessory="chevron"
      className="stats-link"
      onClick={() => nav('/journal')}
    />,
    <Row
      key="t"
      title="Tools"
      subtitle="1RM table, RPE load, DOTS, BMI, body fat, pace."
      accessory="chevron"
      className="stats-link"
      onClick={() => nav('/tools')}
    />,
    storyMonth && (
      <Row
        key="month"
        title="Your month"
        value={storyMonth === todayISO().slice(0, 7) ? 'So far' : monthLabel(storyMonth)}
        accessory="chevron"
        className="stats-link month-story"
        onClick={() => openMonthStory(storyMonth)}
      />
    ),
    ...wrapped.map((y) => (
      <Row
        key={y}
        title="Your year"
        value={y === thisYear ? 'So far' : String(y)}
        accessory="chevron"
        className="stats-link"
        onClick={() => openWrapped(y)}
      />
    )),
  ].filter(Boolean)
  const statsLinks = linkRows.length > 0 && (
    <>
      <h4 className="sec">More</h4>
      <div className="sect-b stats-links" data-stats-links>
        {linkRows}
      </div>
    </>
  )

  return (
    <>
      <div className="hdr">
        <div>
          <h1>Stats</h1>
          <div className="sub">{'Progress & history'}</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="iconbtn" onClick={reportSheet} aria-label="Performance report" title="Performance report">
            <Icon name="note" />
          </button>
          <button className="iconbtn" data-tour="stats-history" onClick={() => nav('/history')} aria-label="History">
            <Icon name="history" />
          </button>
        </div>
      </div>

      {/* The page in four parts (redesign 1.4.5, P5), each with its own heading, and a sticky index
        that jumps to them and follows the scroll. It is still one page: every card is where a
        scroll finds it. /stats?section=lifts (and body, effort) opens on that part. */}
      <StatsIndex sections={sections} />

      <section className="stats-sect" id="stats-overview" data-stats-sect="overview" aria-label="Overview">
        {/* The headline numbers as one divided card: three across, the lifetime total under them at
        full width (a few hundred sessions make a long number). The week streak is not a tile any
        more: it is the card right below, once. */}
        <div className={'kpis' + (bodyOn ? '' : ' two')} data-tour="stats-tiles">
          <div className="tile">
            <div className="l">Workouts</div>
            <div className="v">{workouts.length}</div>
          </div>
          <div className="tile">
            <div className="l">This month</div>
            <div className="v">{monthW}</div>
          </div>
          {bodyOn && (
            <div className="tile">
              <div className="l">Weight 30d</div>
              <div
                className="v"
                style={{ color: bwDelta30 === null ? 'inherit' : bwDeltaColor(bwDelta30, (lastBW(S) || {}).w || 0) }}
              >
                {bwDelta30 === null ? '–' : (bwDelta30 > 0 ? '+' : '') + fmtNum(bwDelta30) + ' ' + S.unit}
              </div>
            </div>
          )}
          {/* Everything ever lifted (Discord): imports included, warm-ups only when the profile
          counts them (#719). */}
          {/* With the rest of the all-time sums under it (Discord, 10-22), and a size to picture. */}
          {lifetime > 0 && (
            <div className="tile wide" data-lifetime-volume>
              <div className="l">Lifted in total</div>
              <div className="v">{fmtVol(Math.round(lifetime), S.unit)}</div>
              <div className="small muted lifetime-sub" data-lifetime-totals>
                {[
                  totals.workouts === 1 ? `${totals.workouts} workout` : `${totals.workouts} workouts`,
                  totals.sets === 1 ? `${totals.sets} set` : `${totals.sets} sets`,
                  ...(totals.hours >= 1 ? [`${fmtNum(Math.round(totals.hours))} h`] : []),
                ].join(' · ')}
              </div>
              {likeness && <div className="small lifetime-like">{likeness}</div>}
            </div>
          )}
        </div>

        {workouts.length > 0 && motivationOn && (
          <StreakCard info={streak} onHelp={() => calendarSheet(undefined, { help: true })} />
        )}
        {/* The month's challenges and the trophy shelf (lib/challenges.js), folded to one line. */}
        {workouts.length > 0 && motivationOn && <ChallengesStatsCard S={S} />}
        {/* Daily form (v1.4.5): what the check-ins say. */}
        {on('health') && <DailyFormCard S={S} />}
        {/* Cardio minutes a week, with a goal if you set one (D#84). */}
        {workouts.length > 0 && <CardioWeekCard S={S} />}

        <div className="card">
          <h2>Activity (last 12 months)</h2>
          <Heatmap
            S={S}
            metric={S.heatmapMetric === 'vol' ? 'vol' : 'time'}
            onMetricChange={(metric) =>
              useStore.getState().update((s) => {
                s.heatmapMetric = metric
              })
            }
            onDay={(iso) => {
              const ws = workouts.filter((w) => workoutDay(w) === iso)
              const only = ws[0]
              if (ws.length === 1 && only) workoutDetailSheet(only)
              else if (ws.length) calendarSheet(iso)
              else dayOverrideSheet(iso)
            }}
          />
        </div>

        {workouts.length > 0 && (
          <>
            <div className="row between stats-list-h">
              <h4 className="sec" style={{ margin: 0 }}>
                Recent workouts
              </h4>
              <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={() => nav('/history')}>
                All {workouts.length}
              </Button>
            </div>
            <div className="list">
              {recent.map((w) => (
                <WorkoutRow key={w.id} w={w} onClick={() => workoutDetailSheet(w)} />
              ))}
            </div>
          </>
        )}
      </section>

      {bodyOn && (
        <section className="stats-sect" id="stats-body" data-stats-sect="body" aria-labelledby="stats-h-body">
          <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-body">
            Body
          </h2>
          <div className="card">
            <div className="row between bw-head" style={{ marginBottom: 8 }}>
              <h2 style={{ margin: 0 }}>Body weight</h2>
              <div className="row" style={{ gap: 8 }}>
                <Button
                  size="sm"
                  icon="target"
                  style={S.targetW ? { color: 'var(--gold-ink)' } : undefined}
                  onClick={goalSheet}
                >
                  {S.targetW ? fmtNum(S.targetW) : 'Goal'}
                </Button>
                <Button size="sm" icon="plus" onClick={() => bwSheet()}>
                  Log
                </Button>
              </div>
            </div>
            <Segmented
              className="seg-range"
              of="Body weight"
              value={range}
              onChange={setRange}
              options={rangeOptions()}
            />
            <BodyWeightNow S={S} />
            <div className="chart">
              <LineChart points={bwPts} h={160} unit={S.unit} goal={S.targetW} overlay={bwAvgOverlay(S, bwPts)} />
            </div>
            {/* the weekly rate and, with one set, how it sits in its corridor (#759) */}
            {S.bodyweight.length > 0 && <WeightRate S={S} />}
            {/* every weigh-in, week by week with its average (Discord 'Weight') */}
            {S.bodyweight.length > 0 && (
              <div className="row" style={{ justifyContent: 'flex-end', marginTop: 4 }}>
                <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={weighInsSheet}>
                  All weigh-ins
                </Button>
              </div>
            )}
          </div>
          {statsLinks}
        </section>
      )}

      <section className="stats-sect" id="stats-lifts" data-stats-sect="lifts" aria-labelledby="stats-h-lifts">
        <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-lifts">
          Lifts
        </h2>
        <div className="card" data-tour="stats-records">
          <h2>Exercise progress</h2>
          {exHist.length ? (
            <>
              {/* What to chart, as one grouped list: the exercise, then the chart of it. */}
              <div className="sect-b ex-pick">
                <SelectRow
                  title="Exercise"
                  sheetTitle="Exercise progress"
                  value={curEx}
                  onChange={setExId}
                  stackedValue
                  options={exHist.map((id) => ({
                    value: id,
                    label: exOptionLabel(id),
                  }))}
                  search={{
                    placeholder: 'Search…',
                    label: 'Search…',
                    emptyLabel: 'No match',
                    match: (option, query) => matchExercise(matcherOf(option.value ?? ''), query),
                  }}
                />
                {exOpts.length > 1 && (
                  <SelectRow title="Chart" value={exMetricValue} onChange={pickMetric} options={exOpts} />
                )}
              </div>
              <Segmented
                className="seg-range"
                of="Exercise progress"
                value={exRange}
                onChange={setExRange}
                options={rangeOptions()}
              />
              <div className="chart">
                {rangeTooShort ? (
                  <div className="empty small">Fewer than two workouts in this period. Pick a longer one.</div>
                ) : onSets ? (
                  <LineChart
                    points={perSetChart?.anchors}
                    series={perSetChart?.series}
                    h={150}
                    unit={perSet?.metric === 'reps' ? 'reps' : XS.unit}
                  />
                ) : onRel ? (
                  <LineChart points={relChartPts} h={150} unit="% BW" />
                ) : onMax ? (
                  <LineChart points={maxChartPts} h={150} unit="reps" />
                ) : onEff ? (
                  <LineChart
                    points={effPts}
                    h={150}
                    unit={hd}
                    color="var(--gold-ink)"
                    invert={kind === 'rir'}
                    yHint={{ hi: 'Harder' }}
                    tickPrefix={hd + ' '}
                  />
                ) : (
                  <LineChart points={chartPts} h={150} unit={exUnit} />
                )}
              </div>
              {exLegend && (
                <ChartLegend
                  className={'ex-legend ' + stylex.props(styles.exLegend).className}
                  items={(perSetChart?.ns ?? []).map((n) => ({
                    key: String(n),
                    mark: 'dot',
                    color: SET_COLORS[n - 1] ?? 'var(--label-2)',
                    label: `Set ${n}`,
                  }))}
                />
              )}
              <div className="small ex-cap">
                <span className="dim">
                  {onSets
                    ? perSet?.metric === 'reps'
                      ? 'Reps in each working set, one line per set number'
                      : 'Estimated 1RM of each working set, one line per set number'
                    : onRel
                      ? relUsed === 'top'
                        ? 'Heaviest set as a share of body weight, per workout'
                        : 'Estimated 1RM as a share of body weight, per workout'
                      : onMax
                        ? 'Most reps in a Max set per workout'
                        : onEff
                          ? 'Average effort per workout'
                          : onE1
                            ? 'Estimated 1RM per workout'
                            : curCardio
                              ? 'Top speed per workout'
                              : curTimed
                                ? 'Longest hold per workout'
                                : repsOnly
                                  ? 'Most reps in a set per workout'
                                  : 'Best set weight per workout'}
                </span>
                {onRel ? (
                  <>
                    {' '}
                    · Best: <b>{fmtNum(Math.max(0, ...relPts.map((p) => p.y * 100)))} % BW</b>
                  </>
                ) : onMax ? (
                  <>
                    {' '}
                    · Best: <b>{maxBest} reps</b>
                  </>
                ) : onEff || onSets ? (
                  ''
                ) : (
                  <>
                    {' '}
                    · Best:{' '}
                    <b>
                      {fmtNum(onE1 ? (e1Best?.est ?? 0) : exBest)} {onE1 ? XS.unit : exUnit}
                    </b>
                  </>
                )}
              </div>
              {onRel &&
                !rangeTooShort &&
                (() => {
                  const inRange = relPts.filter((p) => p.t >= exFrom)
                  const first = inRange[0],
                    last = inRange[inRange.length - 1]
                  if (!first || !last) return null
                  return (
                    <div className="small dim ex-note">
                      {`Body weight over this period: ${fmtNum(first.bw) + ' ' + XS.unit} → ${fmtNum(last.bw) + ' ' + XS.unit}. Bodyweight and assisted exercises count your body weight as part of the load.`}
                    </div>
                  )
                })()}
              {onSets && perSet && (perSet.drop || perSet.hidden > 0) && (
                <div className="small dim ex-note">
                  {perSet.drop &&
                    `Where you most often drop off: set ${perSet.drop.n} (${perSet.drop.count} of ${perSet.drop.of} workouts)`}
                  {perSet.drop && perSet.hidden > 0 ? ' · ' : ''}
                  {perSet.hidden > 0 && `Only the first ${perSet.ns.length} sets are drawn.`}
                </div>
              )}
              {onE1 && e1Best && (
                <div className="small dim ex-note">
                  {`Best estimate from ${fmtNum(e1Best.w) + ' ' + XS.unit + ' × ' + e1Best.r} on ${fmtDate(e1Best.d, true)}. An estimate, not a tested max.`}
                </div>
              )}
              {!onEff && !onE1 && !onMax && !onSets && !onRel && showEff && (
                <div className="small dim ex-note">
                  {`A fuller dot means less left in the tank. The same weight at a lower ${hd} is progress the line alone doesn’t show.`}
                </div>
              )}
              <div className={'ex-days ' + stylex.props(styles.exDays).className} data-ex-days>
                {exList.map((p, i) => {
                  const top = topSetOf(p.sets)
                  const rir = top && effortOn ? rirOf(top) : null
                  return (
                    <div key={i} className="ex-day" {...tappable(() => exerciseHistorySheet(curEx ?? ''))}>
                      <span className={'ex-day-d ' + stylex.props(styles.exDayD).className}>{fmtDate(p.d, true)}</span>
                      <span className={'ex-day-s ' + stylex.props(styles.exDayS).className}>
                        {top ? setLabel(curEx ?? '', strip(top), p.target, speedUnit) : ''}
                      </span>
                      <span className={'ex-day-e ' + stylex.props(styles.exDayE).className}>
                        {rir != null && (
                          <span
                            className={'ex-eff ' + stylex.props(styles.exEff).className}
                            style={{ '--m': 1 - Math.min(4, Math.max(0, rir)) / 4 }}
                          >
                            {hd} {fmtNum(toScale(kind, rir) ?? 0)}
                          </span>
                        )}
                      </span>
                    </div>
                  )
                })}
              </div>
            </>
          ) : (
            <div className="muted small">Finish your first workout and your progress curves will show up here.</div>
          )}
        </div>
        {(workouts.length > 0 || Object.keys(loadOfWeeklyPlan(S)).length > 0) && (
          <MusclesCard S={S} planFocus={planFocus} />
        )}
        {/* Beginner to Elite for the main lifts (lib/strength-level.js); hidden without a weigh-in. */}
        {workouts.length > 0 && on('strength') && <StrengthLevelsCard S={S} />}
        {!effortOn && timeCard && <ExerciseTimeCard S={S} />}
        {!bodyOn && statsLinks}
      </section>

      {hasEffortSect && (
        <section className="stats-sect" id="stats-effort" data-stats-sect="effort" aria-labelledby="stats-h-effort">
          <h2 className={'stats-sect-h ' + stylex.props(styles.statsSectH).className} id="stats-h-effort">
            Effort
          </h2>
          {effortCard && <EffortCard S={S} />}
          {timeCard && <ExerciseTimeCard S={S} />}
        </section>
      )}
    </>
  )
}
