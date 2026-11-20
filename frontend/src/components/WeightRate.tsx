// The weekly rate under the body-weight chart (#759), on Home and in Stats: the trend through the
// last three weeks of weigh-ins (lib/bodyweight.js weightRate), in the profile's unit and in
// percent of body weight, and, with a corridor set, whether it is on pace. Tapping it sets the
// corridor. Without one and without enough weigh-ins it stays out of the way.
import * as stylex from '@stylexjs/stylex'
import { styles } from './WeightRate.styles.ts'
import { useMemo, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { weightRate, rateCorridor, rateStatus, type WeightRate as Rate } from '../lib/bodyweight.ts'
import type { AppState, RateGoal } from '../lib/domain-types.ts'
import Icon from './Icon.tsx'
import { Button, NumberField, Segmented } from './ui.tsx'

// Two decimals, signed: a lean bulk is +0.2 kg a week, and one decimal would round half of it away.
const signed = (v: number) =>
  new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2, signDisplay: 'exceptZero' }).format(
    Math.round(v * 100) / 100 + 0,
  )
const size = (v: number) => new Intl.NumberFormat('en-GB', { maximumFractionDigits: 2 }).format(v)

const STATUS = {
  in: { text: () => 'On pace', color: 'var(--acc-ink)' },
  slow: { text: () => 'Slower than planned', color: 'var(--gold-ink)' },
  fast: {
    text: (dir: RateGoal['dir']) => (dir === 'gain' ? 'Gaining faster than planned' : 'Losing faster than planned'),
    color: 'var(--gold-ink)',
  },
  off: { text: () => 'Outside your range', color: 'var(--gold-ink)' },
}

const rateText = (rate: Extract<Rate, { enough: true }>, unit = 'kg') =>
  `Trend ${signed(rate.perWeek) + ' ' + unit} a week (${signed(rate.pct) + ' %'})`

export default function WeightRate({ S }: { S: AppState }) {
  const rate = useMemo(() => weightRate(S.bodyweight), [S.bodyweight])
  const corridor = rateCorridor(S.rateGoal)
  if (!rate.enough && !corridor) return null
  const status = rateStatus(rate, S.rateGoal)
  return (
    <button type="button" className="bw-rate small" onClick={rateGoalSheet} aria-label="Weekly rate">
      <Icon name="chartLine" style={{ fontSize: 'var(--fs-footnote)' }} />
      <span className={'bw-rate-t ' + stylex.props(styles.bwRateT).className}>
        {rate.enough
          ? rateText(rate, S.unit)
          : 'A few more weigh-ins, spread over the next days, and you get a weekly trend.'}
      </span>
      {status && corridor && <b style={{ color: STATUS[status].color }}>{STATUS[status].text(corridor.dir)}</b>}
      <Icon name="chevronRight" className="dim" style={{ fontSize: 'var(--fs-caption2)', marginInlineStart: 'auto' }} />
    </button>
  )
}

function RateGoalSheet({ close }: { close: () => void }) {
  const S = useStore((s) => s.S)
  const rate = weightRate(S.bodyweight)
  const had = rateCorridor(S.rateGoal)
  const [dir, setDir] = useState<RateGoal['dir']>(S.rateGoal && had ? S.rateGoal.dir : 'lose')
  const [by, setBy] = useState<NonNullable<RateGoal['by']>>(had?.by === 'w' ? 'w' : '%')
  const [lo, setLo] = useState(had ? Math.abs(had.dir === 'gain' ? had.min : had.max) : 0.5)
  const [hi, setHi] = useState(had ? Math.abs(had.dir === 'gain' ? had.max : had.min) : 1)
  const unit = by === 'w' ? S.unit : '%'
  const save = () => {
    const goal = dir === 'hold' ? { dir, by, lo: 0, hi: hi || 0 } : { dir, by, lo: lo || 0, hi: hi || 0 }
    if (!rateCorridor(goal)) {
      useUI.getState().toast('Enter a range first')
      return
    }
    useStore.getState().update((s) => {
      s.rateGoal = goal
    })
    close()
  }
  return (
    <>
      <h3>Weekly rate</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        The trend through your weigh-ins of the last 3 weeks, so one salty dinner does not move it. Give it a range and
        the card tells you whether you are on pace.
      </div>
      {rate.enough && (
        <div className="small" style={{ marginBottom: 12 }}>
          <b>{rateText(rate, S.unit)}</b>
        </div>
      )}
      <Segmented
        value={dir}
        onChange={setDir}
        options={[
          { value: 'lose', label: 'Lose' },
          { value: 'gain', label: 'Gain' },
          { value: 'hold', label: 'Hold' },
        ]}
      />
      <div style={{ height: 10 }} />
      <Segmented
        value={by}
        onChange={setBy}
        options={[
          { value: '%', label: '% of body weight' },
          { value: 'w', label: S.unit },
        ]}
      />
      <div className={'rate-range ' + stylex.props(styles.rateRange).className}>
        {dir === 'hold' ? (
          <label className="measure-field">
            <span>Within ±</span>
            <span className="measure-input">
              <NumberField value={hi} onChange={setHi} aria-label="Within ±" />
              <i>{unit}</i>
            </span>
          </label>
        ) : (
          <>
            <label className="measure-field">
              <span>From</span>
              <span className="measure-input">
                <NumberField value={lo} onChange={setLo} aria-label="From" />
                <i>{unit}</i>
              </span>
            </label>
            <label className="measure-field">
              <span>To</span>
              <span className="measure-input">
                <NumberField value={hi} onChange={setHi} aria-label="To" />
                <i>{unit}</i>
              </span>
            </label>
          </>
        )}
      </div>
      <div className="small dim" style={{ marginBottom: 14 }}>
        {dir === 'hold'
          ? `Hold within ±${size(hi || 0) + ' ' + unit} a week.`
          : dir === 'lose'
            ? `Lose ${size(Math.min(lo || 0, hi || 0))} to ${size(Math.max(lo || 0, hi || 0)) + ' ' + unit} a week.`
            : `Gain ${size(Math.min(lo || 0, hi || 0))} to ${size(Math.max(lo || 0, hi || 0)) + ' ' + unit} a week.`}{' '}
        A cut is often 0.5 to 1 % a week, a lean bulk 0.25 to 0.5 %.
      </div>
      <Button variant="primary" onClick={save}>
        Save
      </Button>
      {had && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="danger"
            onClick={() => {
              useStore.getState().update((s) => {
                s.rateGoal = null
              })
              close()
            }}
          >
            Remove range
          </Button>
        </>
      )}
      <div style={{ height: 8 }} />
      <Button variant="ghost" className="dim" onClick={close}>
        Cancel
      </Button>
    </>
  )
}

export const rateGoalSheet = () => useUI.getState().openSheet((close) => <RateGoalSheet close={close} />)
