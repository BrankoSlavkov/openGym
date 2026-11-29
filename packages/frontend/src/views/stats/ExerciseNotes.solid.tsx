/** @jsxImportSource @solidjs/web */
// The line under the Exercise progress chart (what it plots, the best) and the notes under it.
import { createMemo, Match, Show, Switch } from 'solid-js'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import type { ExerciseProgress } from './create-exercise-progress.solid.ts'

export default function ExerciseNotes(props: { x: ExerciseProgress }) {
  const is = (metric: string) => props.x.metric() === metric
  const unit = () => props.x.ex().weightUnit
  const caption = () => {
    const x = props.x
    switch (x.metric()) {
      case 'sets':
        return x.perSet()?.metric === 'reps'
          ? 'Reps in each working set, one line per set number'
          : 'Estimated 1RM of each working set, one line per set number'
      case 'bodyweight':
        return x.relBasis() === 'top'
          ? 'Heaviest set as a share of body weight, per workout'
          : 'Estimated 1RM as a share of body weight, per workout'
      case 'max':
        return 'Most reps in a Max set per workout'
      case 'effort':
        return 'Average effort per workout'
      case 'e1rm':
        return 'Estimated 1RM per workout'
      default:
        return x.ex().caption
    }
  }
  // The best of what is charted; effort and per set have none.
  const best = () => {
    const x = props.x
    switch (x.metric()) {
      case 'bodyweight':
        return `${fmtNum(x.relBest())} % BW`
      case 'max':
        return `${x.maxBest()} reps`
      case 'effort':
      case 'sets':
        return null
      case 'e1rm':
        return `${fmtNum(x.e1Best()?.est ?? 0)} ${unit()}`
      default:
        return `${fmtNum(x.ex().best)} ${x.ex().unit}`
    }
  }
  const weighed = createMemo(() => {
    const points = props.x.relInRange()
    const first = points[0]
    const last = points[points.length - 1]
    return is('bodyweight') && !props.x.tooShort() && first && last ? { first: first.bw, last: last.bw } : null
  })
  const setNote = createMemo(() => {
    const p = is('sets') ? props.x.perSet() : null
    if (!p) return ''
    const parts: string[] = []
    if (p.drop) parts.push(`Where you most often drop off: set ${p.drop.n} (${p.drop.count} of ${p.drop.of} workouts)`)
    if (p.hidden > 0) parts.push(`Only the first ${p.ns.length} sets are drawn.`)
    return parts.join(' · ')
  })
  return (
    <>
      <div class="small ex-cap">
        <span class="dim">{caption()}</span>
        <Show when={best()}>
          {(b) => (
            <>
              {' '}
              · Best: <b>{b()}</b>
            </>
          )}
        </Show>
      </div>
      <Switch>
        <Match when={weighed()}>
          {(w) => (
            <div class="small dim ex-note">
              {`Body weight over this period: ${fmtNum(w().first)} ${unit()} → ${fmtNum(w().last)} ${unit()}. Bodyweight and assisted exercises count your body weight as part of the load.`}
            </div>
          )}
        </Match>
        <Match when={setNote()}>{(note) => <div class="small dim ex-note">{note()}</div>}</Match>
        <Match when={is('e1rm') && props.x.e1Best()}>
          {(b) => (
            <div class="small dim ex-note">
              {`Best estimate from ${fmtNum(b().w)} ${unit()} × ${b().r} on ${fmtDate(b().d, true)}. An estimate, not a tested max.`}
            </div>
          )}
        </Match>
        <Match when={is('top') && props.x.showEffort()}>
          <div class="small dim ex-note">
            {`A fuller dot means less left in the tank. The same weight at a lower ${props.x.hd()} is progress the line alone doesn’t show.`}
          </div>
        </Match>
      </Switch>
    </>
  )
}
