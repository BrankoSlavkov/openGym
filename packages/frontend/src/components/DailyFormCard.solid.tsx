/** @jsxImportSource @solidjs/web */
// Stats → Overview → Daily form, in Solid (migration-plan.md, C1), beside the React card
// (DailyFormCard.tsx) until Stats converts: what your check-ins say about how the workouts went
// (lib/form-insights.js). Patterns only once there is enough to compare, with the counts on both
// sides and a plain word on how sure it is. The words are in daily-form-card.ts, shared.
import { createMemo, For, Match, Show, Switch } from 'solid-js'
import { styles } from './DailyFormCard.styles.ts'
import { sx } from '../solid/sx.ts'
import { todayISO } from '../lib/format.ts'
import { formDays, formScore, offerCheckin } from '../lib/daily-form.ts'
import { useStore } from '../store/useStore.ts'
import { formInsights, insightProgress } from '../lib/form-insights.ts'
import type { AppState } from '../lib/domain-types.ts'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
import Button from './Button.solid.tsx'
import CardHead from './CardHead.solid.tsx'
import {
  cachedPerformance,
  FLAT_NOTE,
  formTitle,
  insightWords,
  isoBack,
  OFFER_SUB,
  progressNote,
  PROOF_NOTE,
  recentSub,
} from './daily-form-card.ts'

// Asked once, here and never on Start: switched on, the check-in opens before the next workout.
const setOn = (v: boolean) =>
  useStore.getState().update((s) => {
    s.dailyForm = v
  })

export default function DailyFormCard(props: { S: AppState }) {
  const days = createMemo(() => formDays(props.S))
  const offer = createMemo(() => offerCheckin(props.S))
  // The comparison reads every workout (about 120 ms over 2,000 of them), so only for the card that
  // shows it: not for the one-time offer, not when the card is not there at all.
  const needPerf = createMemo(() => days().length > 0 || props.S.dailyForm === true)
  const perf = createDepsMemo(
    () => [
      needPerf(),
      props.S.workouts,
      props.S.unit,
      props.S.oneRmFormula,
      props.S.volumeWarmups,
      props.S.volumeBodyweight,
      props.S.bodyweight,
    ],
    () => (needPerf() ? cachedPerformance(props.S) : []),
  )
  const insights = createDepsMemo(
    () => [needPerf(), perf(), props.S.dayForm],
    () => (needPerf() ? formInsights(props.S, { perf: perf() }) : []),
  )
  const shown = createMemo(() =>
    insights()
      .filter((x) => !x.flat)
      .slice(0, 3),
  )
  const hasFlat = createMemo(() => insights().some((x) => x.flat))
  const progress = createMemo(() => (insights().length ? null : insightProgress(props.S, { perf: perf() })))
  const recent = createMemo(() => {
    const from = isoBack(todayISO(), 14)
    return days().filter((d) => d.d > from).length
  })
  const score = createMemo(() => {
    const todays = days().find((d) => d.d === todayISO())
    return todays ? formScore(todays) : null
  })
  return (
    <Switch>
      <Match when={offer() && !days().length}>
        <div class="card dform-card" data-daily-form="offer">
          <CardHead
            icon="moon"
            tint="var(--indigo)"
            eyebrow="Daily form"
            title="Check in before workouts?"
            sub={OFFER_SUB}
          />
          <div class="card-head-indent row" style={{ gap: '8px', 'margin-top': '10px' }}>
            <Button size="sm" variant="tinted" icon="check" onClick={() => setOn(true)}>
              Turn it on
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setOn(false)}>
              Not for me
            </Button>
          </div>
        </div>
      </Match>
      <Match when={days().length || props.S.dailyForm === true}>
        <div class="card dform-card" data-daily-form="">
          <CardHead
            icon="moon"
            tint="var(--indigo)"
            eyebrow="Daily form"
            title={formTitle(score())}
            sub={recentSub(recent())}
          />
          <Show when={shown().length > 0}>
            <div {...sx('dfc-ins', styles.dfcIns)} data-insights="">
              <For each={shown()}>
                {(x) => {
                  const w = () => insightWords(x, props.S)
                  return (
                    <div class="dfc-in">
                      <div {...sx('dfc-in-m', styles.dfcInM)}>
                        <span {...sx('dfc-in-t', styles.dfcInT)}>{w().title}</span>
                        <span {...sx('dfc-in-s', styles.dfcInS)}>{w().sub}</span>
                      </div>
                      <span class={'dfc-in-v' + (x.diff > 0 ? ' up' : ' down')}>{w().value}</span>
                    </div>
                  )
                }}
              </For>
            </div>
          </Show>
          <Show when={!shown().length && hasFlat()}>
            <div class="small muted dfc-note">{FLAT_NOTE}</div>
          </Show>
          <Show when={progress()}>
            {(p) => <div class="small muted dfc-note">{progressNote(p().have, p().need)}</div>}
          </Show>
          <Show when={insights().length > 0}>
            <div class="small dim dfc-note">{PROOF_NOTE}</div>
          </Show>
        </div>
      </Match>
    </Switch>
  )
}
