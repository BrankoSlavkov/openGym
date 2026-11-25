import { useMemo } from 'react'
import { useNavigate } from '../../router/hooks.tsx'
import { useStore } from '../../store/useStore.ts'
import { lastBW, workoutDay, lifetimeVolume } from '../../lib/history.ts'
import { fmtNum, fmtVol, todayISO } from '../../lib/format.ts'
import { lifetimeTotals, likenessOf } from '../../lib/lifetime.ts'
import { LB_KG } from '../../lib/units.ts'
import CardioWeekCard from '../../components/CardioWeek.tsx'
import { calendarSheet, dayOverrideSheet, workoutDetailSheet, WorkoutRow, bwDeltaColor } from '../../sheets.tsx'
import Heatmap from '../../components/Heatmap.tsx'
import { StreakCard } from '../../components/Streak.tsx'
import { ChallengesStatsCard } from '../../components/Challenges.tsx'
import DailyFormCard from '../../components/DailyFormCard.tsx'
import { streakInfo } from '../../lib/streak.ts'
import { weighInAt } from '../../lib/bodyweight.ts'
import { Button } from '../../components/ui.tsx'
import { isOn } from '../../lib/modules.ts'
import { RECENT_ROWS } from './shared.ts'
import type { ProfileState } from '../../store/useStore.ts'
import type { ModuleId } from '../../lib/modules.ts'

// The Overview part of Stats: the headline numbers, the streak, the year of activity and the last workouts.
export default function StatsOverview({
  S,
  bodyOn,
  motivationOn,
}: {
  S: ProfileState
  bodyOn: boolean
  motivationOn: boolean
}) {
  const nav = useNavigate()
  const now = Date.now()
  const on = (id: ModuleId) => isOn(S, id)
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
  const recent = [...workouts].reverse().slice(0, RECENT_ROWS)

  return (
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
  )
}
