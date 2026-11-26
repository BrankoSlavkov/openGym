/** @jsxImportSource @solidjs/web */
// Home's body-weight card (migration-plan.md, C1): the latest weigh-in and its change, the recent
// average, the 30-day change, the chart of the last 30 with its average line, the weekly rate, the
// goal and every weigh-in. One trailing action, Log; the goal lives at the foot of the card (P2).
import { createMemo, Show } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { fmtNum, fmtDate } from '../../lib/format.ts'
import { lastBW } from '../../lib/history.ts'
import { weighInAt, recentAverage, rollingAverage } from '../../lib/bodyweight.ts'
import { bwAvgOverlay, bwDeltaTone } from '../../lib/bw-summary.ts'
import { ReactIsland } from '../../solid/ReactIsland.solid.tsx'
import Icon from '../../components/Icon.solid.tsx'
import Button from '../../components/Button.solid.tsx'
import CardHead from '../../components/CardHead.solid.tsx'
import { LineChart, WeightRate } from '../../shell/react-parts.ts'
import { bwSheet, goalSheet, weighInsSheet } from '../../components/sheets/solid-sheets-lazy.ts'

export default function WeightCard() {
  const S = useStore.select((s) => s.S)
  const list = useStore.select((s) => s.S.bodyweight)
  const unit = useStore.select((s) => s.S.unit)
  const target = useStore.select((s) => s.S.targetW)
  const bw = createMemo(() => lastBW({ bodyweight: list() }))
  const delta = createMemo(() => {
    const prev = list().length > 1 ? list()[list().length - 2] : null
    const last = bw()
    return last && prev ? last.w - prev.w : null
  })
  // the mean of the last five weigh-in days, each day's first reading (lib/bodyweight.js)
  const avg = createMemo(() => recentAverage(list()))
  const monthDelta = createMemo(() => {
    const cutoff = Date.now() - 30 * 86400000
    const recent = list().filter((b) => weighInAt(b) > cutoff)
    const first = recent[0],
      last = recent.at(-1)
    return first && last && recent.length > 1 ? last.w - first.w : null
  })
  // the chart's 30 days, each with its 5-day average beside it (a second line, and the tooltip)
  const chart = createMemo(() => {
    const byDay = new Map(rollingAverage(list()).map((a) => [a.d, a]))
    const points = list()
      .slice(-30)
      .map((b) => {
        const a = byDay.get(b.d)
        return { t: weighInAt(b), y: b.w, d: b.d, note: a ? `${a.n}-day average` + ' ' + fmtNum(a.avg) : undefined }
      })
    return { points, overlay: bwAvgOverlay(list(), points) }
  })
  const goalStyle = () => (target() ? { color: 'var(--gold-ink)' } : undefined)
  const goalText = (w: number) => {
    const t = target()!
    const gap = fmtNum(Math.abs(t - w)) + ' ' + unit()
    return `Goal ${fmtNum(t)} ${unit()} · ${Math.abs(t - w) < 0.05 ? 'reached!' : t > w ? `${gap} to gain` : `${gap} to lose`}`
  }
  return (
    <div class="card">
      <CardHead
        icon="scale"
        tint="var(--teal)"
        title="Body weight"
        class="bw-head"
        action={
          <Button size="sm" icon="plus" onClick={() => bwSheet()}>
            Log
          </Button>
        }
      />
      <Show
        when={bw()}
        fallback={
          <>
            <div class="muted small">
              {S().weighIn === false
                ? 'No weigh-ins yet. Log your weight to start the curve.'
                : 'No weigh-ins yet. Log your weight to start the curve (we also ask before every workout).'}
            </div>
            <Button
              size="sm"
              variant="ghost"
              icon="target"
              class="bw-goal"
              style={{ 'margin-top': '6px', ...(goalStyle() ?? {}) }}
              onClick={() => goalSheet()}
            >
              {target() ? fmtNum(target()!) : 'Goal'}
            </Button>
          </>
        }
      >
        {(b) => (
          <>
            <div class="row" style={{ gap: '8px', 'align-items': 'baseline' }}>
              <div class="big">
                {fmtNum(b().w)}{' '}
                <span class="muted" style={{ 'font-size': 'var(--fs-callout)' }}>
                  {unit()}
                </span>
              </div>
              {/* only when it actually moved: an unchanged weight used to read as "− 0" */}
              <Show when={delta()}>
                {(d) => (
                  <span
                    class="small row"
                    style={{ gap: '2px', 'font-weight': 500, color: bwDeltaTone(d(), b().w, target()) }}
                  >
                    <Icon name={d() > 0 ? 'arrowUp' : 'arrowDown'} style={{ 'font-size': 'var(--fs-caption)' }} />
                    {fmtNum(Math.abs(d()))}
                  </span>
                )}
              </Show>
              <span class="dim small" style={{ 'margin-inline-start': 'auto' }}>
                {fmtDate(b().d, true)}
              </span>
            </div>
            <Show when={avg()}>
              {(a) => (
                <div class="small muted bw-avg row" style={{ 'margin-top': '2px', gap: '6px' }}>
                  {/* the swatch is the legend of the average line on the chart below */}
                  <span class="bw-avg-m" aria-hidden="true" />
                  {`${a().n}-day average`}{' '}
                  <b style={{ color: 'var(--label)' }}>
                    {fmtNum(a().avg)} {unit()}
                  </b>
                </div>
              )}
            </Show>
            <div class="small muted row" style={{ 'margin-top': '2px', gap: '6px' }}>
              30-day change
              <b style={{ color: monthDelta() === null ? 'var(--label)' : bwDeltaTone(monthDelta(), b().w, target()) }}>
                {monthDelta() === null ? '–' : (monthDelta()! > 0 ? '+' : '') + fmtNum(monthDelta()!) + ' ' + unit()}
              </b>
            </div>
            <div class="chart" style={{ 'margin-top': '8px' }}>
              <ReactIsland
                component={LineChart}
                props={{ points: chart().points, h: 130, unit: unit(), goal: target(), overlay: chart().overlay }}
              />
            </div>
            {/* the weekly rate and, with one set, how it sits in its corridor (#759) */}
            <ReactIsland component={WeightRate} props={{ S: S() }} />
            <div class="row between" style={{ 'margin-top': '4px' }}>
              {/* the goal and how far it is, at the foot of the card; a tap changes it */}
              <Button
                size="sm"
                variant="ghost"
                icon="target"
                class="bw-goal"
                style={goalStyle()}
                onClick={() => goalSheet()}
              >
                {target() ? goalText(b().w) : 'Goal'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                trailingIcon="chevronRight"
                data-tour="home-weighins"
                onClick={() => weighInsSheet()}
              >
                All weigh-ins
              </Button>
            </div>
          </>
        )}
      </Show>
    </div>
  )
}
