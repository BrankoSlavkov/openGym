/** @jsxImportSource @solidjs/web */
// How hard the training was: the half of the picture a volume chart cannot show. Everything
// is computed in RIR (lib/effort.ts) and converted to whichever scale this profile reads.
// Every number carries how much of the training it speaks for: rating is optional and off by
// default, so a partly rated history is the normal case, and an average without its
// denominator would quietly speak for sets that were never rated. In Solid (migration-plan.md, D5b).
import { createMemo, createSignal, Show } from 'solid-js'
import { styles } from '../Stats.styles.ts'
import { sx } from '../../solid/sx.ts'
import { createProfileView } from '../../solid/create-profile-view.ts'
import { effortOf } from '../../lib/history.ts'
import { fmtNum } from '../../lib/format.ts'
import {
  displayScale,
  scaleName,
  toScale,
  effortSummary,
  effortWeeks,
  effortHistogram,
  HARD_RIR,
} from '../../lib/effort.ts'
import { anchorsByWorkout, resolveSetRir } from '../../lib/recovery.ts'
import LineChart, { type ChartPoint } from '../../components/LineChart.solid.tsx'
import { StackBar, type StackPart } from '../../components/StatBars.solid.tsx'
import { Segmented } from '../../components/ui.solid.ts'
import type { SetRow, Workout, WorkoutEntry } from '../../lib/domain-types.ts'
import type { ProfileState } from '../../store/useStore.ts'
import { profileBodyweightKg } from './shared.ts'
import { STATS_FIELDS } from './stats-fields.ts'

// The bins of the stacked bar, hardest first, as one ordered ramp of the effort colour: the
// harder the set, the more ink (dataviz: ordered categories take one hue, light to dark). Steps of
// opacity on the one ink, so the ramp needs no colour-mix fallback. Sets past the hard line are
// grey, as their bars were.
const EFFORT_RAMP = [1, 0.72, 0.5, 0.34]
const WINDOWS = [
  { value: 30, label: '30d' },
  { value: 90, label: '90d' },
  { value: 365, label: '1Y' },
  { value: 0, label: 'All' },
]

export default function EffortCard(props: { S: ProfileState }) {
  const [win, setWin] = createSignal(90)
  const S = createProfileView(() => props.S, STATS_FIELDS.effort)
  const kind = createMemo(() => displayScale(S()))
  const hd = () => scaleName(kind())
  // Every set without a logged rating is estimated (the same precedence fatigue scoring uses:
  // logged effort first, Epley-inverse estimate against the 90-day anchor second), so the
  // average always speaks for the whole training, not just the rated subset. Estimates never
  // override a real rating, so a fully rated window still reads exactly its logged numbers.
  // The summary, the weekly curve and the histogram each walk the same sets; a set's reading
  // depends only on the anchors and options, so it is worked out once per set, not three times.
  const resolve = createMemo(() => {
    const opts = { unit: S().unit, bodyweightKg: profileBodyweightKg(S()) }
    const anchors = anchorsByWorkout(S().workouts, opts)
    const seen = new WeakMap<SetRow, ReturnType<typeof resolveSetRir>>()
    return (s: SetRow, w: Workout, e: WorkoutEntry) => {
      if (seen.has(s)) return seen.get(s)
      const r = resolveSetRir(s, s, e, w, anchors.get(w), opts)
      seen.set(s, r)
      return r
    }
  })
  const sum = createMemo(() => effortSummary(S(), win(), resolve()))
  // The week's set count rides along in the tooltip, because the pair is the reading:
  // volume up with effort up is fatigue piling up, volume up with effort flat is adaptation.
  const points = createMemo((): ChartPoint[] =>
    effortWeeks(S(), win(), resolve()).map((w) => ({
      t: w.t,
      y: toScale(kind(), w.rir) ?? 0,
      note: `${w.sets} sets`,
    })),
  )
  // Bins run hardest-first in both scales: RIR 0 and RPE 10 are the same set.
  const binLabel = (b: { rir: number; tail: boolean }) =>
    kind() === 'rpe' ? (b.tail ? '≤ 6' : String(10 - b.rir)) : b.tail ? b.rir + '+' : String(b.rir)
  const parts = createMemo(() =>
    effortHistogram(S(), win(), resolve()).map((b, i): StackPart => {
      const part = { key: String(b.rir), label: hd() + ' ' + binLabel(b), n: b.n, share: b.pct || 0 }
      return b.rir <= HARD_RIR
        ? { ...part, color: 'var(--gold-ink)', opacity: EFFORT_RAMP[Math.min(i, 3)] }
        : { ...part, color: 'var(--label-3)' }
    }),
  )
  const off = createMemo(() => effortOf(S()) === 'none')

  return (
    <div class="card effort-card">
      <h2>
        Effort{' '}
        <span class="dim">
          · how close to failure
          {sum().est > 0 ? ' · estimated' : ''}
        </span>
      </h2>
      <Segmented class="seg-range" of="Effort" value={win()} onChange={setWin} options={WINDOWS} />
      <Show
        when={sum().rated !== 0 || sum().est !== 0}
        fallback={<div class="muted small">No rated sets in this period.</div>}
      >
        {/* One figure leads (the average); the share of hard sets is its sentence, in ink, not a
          second headline in yellow competing with it. */}
        <div {...sx('effort-head', styles.effortHead)}>
          <span {...sx('stat-v', styles.statV)}>
            {sum().avg == null ? '–' : fmtNum(toScale(kind(), sum().avg) ?? 0) + ' ' + hd()}
          </span>
          <span class="small dim">average effort</span>
        </div>
        <div class="small effort-sub">
          <Show when={sum().hardPct != null}>
            <b>{Math.round((sum().hardPct ?? 0) * 100)}%</b>{' '}
            {`at ${hd()} ${fmtNum(toScale(kind(), HARD_RIR) ?? 0)} or harder`} ·{' '}
          </Show>
          <span class="dim">
            {sum().est > 0
              ? `${sum().rated} rated · ${sum().est} estimated of ${sum().done} sets`
              : `${sum().rated} of ${sum().done} finished sets rated`}
          </span>
        </div>
        <Show when={off()}>
          <div class="small effort-off">Effort per set is off. Turn it on in Settings → Workout to keep rating.</div>
        </Show>
        <Show when={points().length > 1}>
          <h4 class="sec">Week by week</h4>
          {/* Harder is up on either scale, and the axis says so in words: an RIR axis counts down
            as the sets get harder, so its 0 sits at the top. */}
          <div class="chart">
            <LineChart
              points={points()}
              h={140}
              unit={hd()}
              color="var(--gold-ink)"
              invert={kind() === 'rir'}
              yHint={{ hi: 'Harder' }}
              tickPrefix={hd() + ' '}
            />
          </div>
        </Show>
        <h4 class="sec">Where the sets land</h4>
        <StackBar
          parts={parts()}
          ariaLabel="Where the sets land"
          fmtValue={(p) => (p.n ? p.n + ' · ' + Math.round(p.share * 100) + '%' : '–')}
        />
        <div class="small dim effort-foot">
          Most working sets belong close to failure, not at it. Half at the floor and half at the top still average out
          to a healthy-looking middle.
        </div>
      </Show>
    </div>
  )
}
