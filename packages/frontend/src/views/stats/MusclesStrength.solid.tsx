/** @jsxImportSource @solidjs/web */
// The Muscles card's Strength view: retained strength per muscle, and the exercises behind it.
import { createMemo, For, Show } from 'solid-js'
import { componentStyles, styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { EXIDX } from '../../lib/exercises.ts'
import { workoutAt } from '../../lib/history.ts'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import { exerciseNameClass } from '../../lib/exercise-name.ts'
import { loadOfWorkouts, rankOf, MUSCLE_NAME } from '../../lib/muscles.ts'
import { STRENGTH_FLOOR, strengthOf } from '../../lib/recovery.ts'
import { strengthExerciseRowsForMuscle } from '../../lib/strength-exercises.ts'
import BodyMap from '../../components/BodyMap.solid.tsx'
import { BarRow } from '../../components/StatBars.solid.tsx'
import { exerciseHistorySheet } from '../../components/sheets/solid-sheets-lazy.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { STRENGTH_LEVELS, latestMuscleTraining, round1, weeksSinceTraining } from './muscles.ts'
import { profileBodyweightKg } from './shared.ts'
import { STATS_FIELDS } from './stats-fields.ts'
import type { MusclePicks } from './create-muscle-picks.solid.ts'

type StrengthRow = ReturnType<typeof strengthExerciseRowsForMuscle>[number]

function StrengthLegend() {
  return (
    <div class="hm-legend hm-strength" aria-label="Strength">
      <span>
        1 <span class="dim">full</span>
      </span>
      <div class="hm-c l4" />
      <div class="hm-c l3" />
      <div class="hm-c l2" />
      <div class="hm-c l1" />
      <div class="hm-c l0" />
      <span>
        {fmtNum(STRENGTH_FLOOR)} <span class="dim">floor</span>
      </span>
    </div>
  )
}

// A row quotes the exercise's estimated 1RM, so a tap opens the exercise history sheet: the curve
// behind that number plus the last sessions set by set.
function ExerciseRow(props: { row: StrengthRow; muscle: string | null; unit: string }) {
  const pct = () => Math.round(props.row.decay * 100)
  return (
    <BarRow
      class="sbar-2l"
      fill={pct() / 100}
      label={
        <>
          <span {...sx('sbar-l1', componentStyles.sbarL1)}>
            <span class={EXIDX[props.row.id] ? exerciseNameClass(EXIDX[props.row.id]) : undefined}>
              {props.row.name}
            </span>
            <span {...sx('sbar-tag', styles.sbarTag)}>
              {props.row.primary === props.muscle ? 'primary' : 'secondary'}
            </span>
          </span>
          <span {...sx('sbar-l2', styles.sbarL2)}>
            Est. 1RM: {fmtNum(props.row.est)} {props.unit} · {fmtDate(props.row.estDate, true)}
          </span>
        </>
      }
      value={
        <>
          <b>
            {fmtNum(props.row.current)} {props.unit}
          </b>
          <span {...sx('sbar-of', styles.sbarOf)}> · {pct()}%</span>
        </>
      }
      onClick={() => exerciseHistorySheet(props.row.id)}
    />
  )
}

// A detrained muscle: the bar is retained strength, the value says how long ago the muscle was
// last trained, with its sets in the last 90 days when there are any.
function DetrainedRow(props: { muscle: string; strength: number; sets: number; hint: string }) {
  return (
    <BarRow
      class={props.sets ? 'sbar-2l' : ''}
      fill={props.strength}
      label={MUSCLE_NAME[props.muscle]}
      value={
        <Show when={props.sets} fallback={props.hint}>
          <b>{`${fmtNum(props.sets)} sets`}</b>
          <span {...sx('sbar-l2', styles.sbarL2)}>{props.hint}</span>
        </Show>
      }
    />
  )
}

export default function MusclesStrength(props: { S: ProfileState; now: number; picks: MusclePicks }) {
  const S = createProfileView(() => props.S, STATS_FIELDS.recovery)
  const liftS = createProfileView(() => props.S, STATS_FIELDS.strengthRows)
  const strength = createMemo(() =>
    strengthOf(S().workouts, props.now, { bodyweightKg: profileBodyweightKg(S()), unit: S().unit }),
  )
  const rows = createMemo(() => {
    const m = props.picks.sel()
    return m ? strengthExerciseRowsForMuscle(liftS(), props.now, m) : []
  })
  const lastTrained = createMemo(() => latestMuscleTraining(S().workouts))
  const hint = (slug: string) => {
    const at = lastTrained()[slug]
    return at == null ? 'not trained' : `Weeks since training: ${weeksSinceTraining(props.now, at)}`
  }
  const detrained = createMemo(() => rankOf(strength()).worked.filter((slug) => (strength()[slug] ?? 0) < 1))
  const sets90 = createMemo(() =>
    detrained().length
      ? loadOfWorkouts(
          S().workouts.filter((w) => workoutAt(w) > props.now - 90 * 86400000),
          null,
        )
      : {},
  )
  return (
    <>
      <BodyMap
        class="tappable hm-strength"
        load={strength()}
        thresholds={STRENGTH_LEVELS}
        body={props.S.body}
        selected={props.picks.sel()}
        onMuscle={props.picks.toggleSel}
      />
      <StrengthLegend />
      <div class="muted small" style={{ 'margin-top': '10px' }}>
        Strength shows retained muscle strength. Train again to reset it.
      </div>
      <Show
        when={props.picks.sel()}
        fallback={
          <div class="muted small" style={{ 'margin-top': '10px' }}>
            Tap a muscle to see its exercises.
          </div>
        }
      >
        {(m) => (
          <>
            <h4 class="sec" style={{ 'margin-top': '14px' }}>
              Exercises · {MUSCLE_NAME[m()]}
            </h4>
            <Show
              when={rows().length > 0}
              fallback={<div class="muted small">No exercises with an estimated 1RM yet.</div>}
            >
              <div {...sx('sbar-list', componentStyles.sbarList)}>
                <For each={rows()} keyed={(r) => r.id}>
                  {(r) => <ExerciseRow row={r()} muscle={m()} unit={liftS().unit} />}
                </For>
              </div>
            </Show>
          </>
        )}
      </Show>
      <Show when={detrained().length > 0}>
        <div {...sx('sbar-list', componentStyles.sbarList)} style={{ 'margin-top': '8px' }}>
          <For each={detrained()}>
            {(slug) => (
              <DetrainedRow
                muscle={slug}
                strength={strength()[slug] ?? 0}
                sets={round1(sets90()[slug])}
                hint={hint(slug)}
              />
            )}
          </For>
        </div>
      </Show>
    </>
  )
}
