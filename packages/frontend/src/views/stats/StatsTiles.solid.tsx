/** @jsxImportSource @solidjs/web */
// The headline numbers as one divided card, with the lifetime total under them at full width (a few
// hundred sessions make a long number). The week streak is not a tile any more: it is the card
// right below, once.
import { createMemo, Show } from 'solid-js'
import { workoutDay, lifetimeVolume } from '../../lib/history.ts'
import { fmtNum, fmtVol, todayISO } from '../../lib/format.ts'
import { lifetimeTotals, likenessOf } from '../../lib/lifetime.ts'
import { LB_KG } from '../../lib/units.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { STATS_FIELDS } from './stats-fields.ts'

export default function StatsTiles(props: { S: ProfileState }) {
  const S = createProfileView(() => props.S, STATS_FIELDS.lifetime, { daily: true })
  const monthW = createMemo(() => {
    const month = todayISO().slice(0, 7)
    return S().workouts.filter((w) => workoutDay(w)?.slice(0, 7) === month).length
  })
  const lifetime = createMemo(() => lifetimeVolume(S()))
  const totals = createMemo(() => {
    const { workouts, sets, hours } = lifetimeTotals(S())
    return [
      workouts === 1 ? `${workouts} workout` : `${workouts} workouts`,
      sets === 1 ? `${sets} set` : `${sets} sets`,
      ...(hours >= 1 ? [`${fmtNum(Math.round(hours))} h`] : []),
    ].join(' · ')
  })
  const likeness = createMemo(() => likenessOf(S().unit === 'lb' ? lifetime() * LB_KG : lifetime()))
  return (
    <div class="kpis two" data-tour="stats-tiles">
      <div class="tile">
        <div class="l">Workouts</div>
        <div class="v">{S().workouts.length}</div>
      </div>
      <div class="tile">
        <div class="l">This month</div>
        <div class="v">{monthW()}</div>
      </div>
      {/* Everything ever lifted (Discord): imports included, warm-ups only when the profile counts
          them (#719). With the rest of the all-time sums under it, and a size to picture. */}
      <Show when={lifetime() > 0}>
        <div class="tile wide" data-lifetime-volume="true">
          <div class="l">Lifted in total</div>
          <div class="v">{fmtVol(Math.round(lifetime()), S().unit)}</div>
          <div class="small muted lifetime-sub" data-lifetime-totals="true">
            {totals()}
          </div>
          <Show when={likeness()}>
            <div class="small lifetime-like">{likeness()}</div>
          </Show>
        </div>
      </Show>
    </div>
  )
}
