import { componentStyles, styles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useNavigate } from '../../router/hooks.tsx'
import { workoutDay } from '../../lib/history.ts'
import { fmtNum, fmtDate, todayISO, isoOf, weekKey, weekStartOf } from '../../lib/format.ts'
import { nameIn } from '../../lib/a11y-name.ts'
import Icon from '../../components/Icon.tsx'
import { muscleTargetsSheet } from '../../components/WeeklySets.tsx'
import { TARGET_MUSCLES, targetOf, statusOf } from '../../lib/muscle-targets.ts'
import { BarRow, ChartLegend } from '../../components/StatBars.tsx'
import BodyMap, { BodyMapLegend } from '../../components/BodyMap.tsx'
import { loadOfWeeklyPlan, loadOfWorkouts, muscleBalanceWindow, MUSCLES, MUSCLE_NAME } from '../../lib/muscles.ts'
import { isHardSet } from '../../lib/effort.ts'
import { Button, Segmented, MenuButton } from '../../components/ui.tsx'
import { MUSCLE_ROWS, SET_STATUS, round1, weeksIn } from './muscles.ts'
import type { Dispatch, SetStateAction } from 'react'
import type { MuscleRow } from './muscles.ts'
import type { ProfileState } from '../../store/useStore.ts'

/** What the Muscles card hands its Sets view: the profile, the clock and the card's own state. */
interface MusclesSetsProps {
  S: ProfileState
  now: number
  mode: string
  setMode: Dispatch<SetStateAction<string>>
  win: number
  setWin: Dispatch<SetStateAction<number>>
  weekOffset: number
  setWeekOffset: Dispatch<SetStateAction<number>>
  hard: boolean
  setHard: Dispatch<SetStateAction<boolean>>
  sel: string | null
  setSel: Dispatch<SetStateAction<string | null>>
  more: boolean
  setMore: Dispatch<SetStateAction<boolean>>
  missOpen: boolean
  setMissOpen: Dispatch<SetStateAction<boolean>>
  toggleSel: (m: string) => void
  reset: () => void
}

// The Muscles card's Sets view: the map and one bar per muscle against its target range.
export default function MusclesSets({
  S,
  now,
  mode,
  setMode,
  win,
  setWin,
  weekOffset,
  setWeekOffset,
  hard,
  setHard,
  sel,
  setSel,
  more,
  setMore,
  missOpen,
  setMissOpen,
  toggleSel,
  reset,
}: MusclesSetsProps) {
  const nav = useNavigate()
  const workouts = S.workouts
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
      <BodyMap className="tappable" load={planned ? plan : done} body={S.body} selected={sel} onMuscle={toggleSel} />
      <BodyMapLegend />
      {empty ? (
        <div className="muted small">{planned ? 'No muscle volume planned.' : 'No workouts in this period yet.'}</div>
      ) : (
        <>
          <div className={'sbar-list ' + stylex.props(componentStyles.sbarList).className}>{rows.map(barRow)}</div>
          {selFind && (
            <div className={'sbar-find ' + stylex.props(componentStyles.sbarFind).className}>{findExercises(sel)}</div>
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
  )
}
