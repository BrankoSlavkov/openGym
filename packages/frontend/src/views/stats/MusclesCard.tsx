import { useMemo, useState } from 'react'
import { fatigueOf, strengthOf } from '../../lib/recovery.ts'
import { strengthExerciseRowsForMuscle } from '../../lib/strength-exercises.ts'
import { fatigueRecoveryMs, recoveryEtas } from '../../lib/recovery-view.ts'
import { activityStimuli } from '../../lib/activities.ts'
import { Segmented } from '../../components/ui.tsx'
import { profileBodyweightKg } from './shared.ts'
import { latestMuscleTraining, weeksSinceTraining } from './muscles.ts'
import { useNow } from './use-now.ts'
import MusclesSets from './MusclesSets.tsx'
import MusclesFatigue from './MusclesFatigue.tsx'
import MusclesStrength from './MusclesStrength.tsx'
import type { ProfileState } from '../../store/useStore.ts'

/* Muscles (stats redesign): one card where there were three lists of sets per muscle ("Muscle
   balance", "Sets per muscle this week", "Weekly muscle volume"). The map on top, then one bar per
   main muscle against its target range (lib/muscle-targets.js): Completed counts the sets you did
   (a week, or the weekly average of a longer window), Planned the sets your plan programs in a
   week. This week's plan rides along on the Completed bars as a tick, so the old "11/11 · 100%"
   is still there to read. Fatigue and Strength stay one tap away in the same card. */
export default function MusclesCard({ S, planFocus = false }: { S: ProfileState; planFocus?: boolean }) {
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
  const selFatigue = sel ? fatigue[sel] || 0 : 0
  const selRecovery = sel ? fatigueRecoveryMs(selFatigue, sel) : { toRecoveringMs: null, toReadyMs: null }
  const etas = useMemo(() => recoveryEtas(fatigue, now), [fatigue, now])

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
        <MusclesSets
          S={S}
          now={now}
          mode={mode}
          setMode={setMode}
          win={win}
          setWin={setWin}
          weekOffset={weekOffset}
          setWeekOffset={setWeekOffset}
          hard={hard}
          setHard={setHard}
          sel={sel}
          setSel={setSel}
          more={more}
          setMore={setMore}
          missOpen={missOpen}
          setMissOpen={setMissOpen}
          toggleSel={toggleSel}
          reset={reset}
        />
      ) : view === 'fatigue' ? (
        <MusclesFatigue
          S={S}
          fatigue={fatigue}
          etas={etas}
          sel={sel}
          toggleSel={toggleSel}
          selFatigue={selFatigue}
          selRecovery={selRecovery}
          now={now}
        />
      ) : (
        <MusclesStrength
          S={S}
          strength={strength}
          sel={sel}
          toggleSel={toggleSel}
          muscleExercises={muscleExercises}
          workouts={workouts}
          now={now}
          strengthHint={strengthHint}
        />
      )}
    </div>
  )
}
