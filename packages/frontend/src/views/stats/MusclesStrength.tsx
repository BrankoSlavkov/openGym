import { componentStyles, styles } from '../Stats.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { EXIDX } from '../../lib/exercises.ts'
import { workoutAt } from '../../lib/history.ts'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import { exerciseNameClass } from '../../lib/exercise-name.ts'
import { exerciseHistorySheet } from '../../sheets.tsx'
import { BarRow } from '../../components/StatBars.tsx'
import BodyMap from '../../components/BodyMap.tsx'
import { loadOfWorkouts, rankOf, MUSCLE_NAME } from '../../lib/muscles.ts'
import { STRENGTH_FLOOR } from '../../lib/recovery.ts'
import { STRENGTH_LEVELS, round1 } from './muscles.ts'
import type { strengthExerciseRowsForMuscle } from '../../lib/strength-exercises.ts'
import type { Workout } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'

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

/** What the Muscles card hands its Strength view. */
interface MusclesStrengthProps {
  S: ProfileState
  strength: Record<string, number>
  sel: string | null
  toggleSel: (m: string) => void
  muscleExercises: ReturnType<typeof strengthExerciseRowsForMuscle>
  workouts: readonly Workout[]
  now: number
  strengthHint: (slug: string) => string
}

// The Muscles card's Strength view: retained strength per muscle, and the exercises behind it.
export default function MusclesStrength({
  S,
  strength,
  sel,
  toggleSel,
  muscleExercises,
  workouts,
  now,
  strengthHint,
}: MusclesStrengthProps) {
  return (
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
                        <span className={EXIDX[row.id] ? exerciseNameClass(EXIDX[row.id]) : undefined}>{row.name}</span>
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
  )
}
