import { componentStyles, styles } from '../../sheets.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { useMemo, useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { fmtNum, todayISO } from '../../lib/format.ts'
import { lastBW } from '../../lib/history.ts'
import { closeThenNav } from '../../lib/nav.ts'
import DateField from '../DateField.tsx'
import Icon from '../Icon.tsx'
import { Button, Slider, NumberField } from '../ui.tsx'
import {
  addWeighIn,
  editWeighIn,
  readingsOf,
  allReadings,
  defaultTimeFor,
  cleanTime,
  timeOf,
  DEFAULT_TIME,
} from '../../lib/weigh-ins.ts'
import type { WeightUnit } from '../../lib/domain-types.ts'
import { toast, ui, update } from './shared/store.ts'
import { WeighInRow, weighInsSheet } from './WeighInsSheet.tsx'

/* ============================ weight picker (shared: body weight + goal) ============================ */
// Fixed range, not a moving window — a window that resizes itself mid-drag (the previous
// attempt) makes the thumb's position unpredictable: every time it grows, everything already
// placed on it shifts toward one side. A static range never has that problem, at the cost of
// coarser precision per pixel — the +/- buttons, and typing straight into the read-out, cover
// exact values.
// The ceiling follows the profile's unit: 300 covers a body weight or a working weight in
// kg, but as pounds it cut off at 136 kg — below plenty of people's body weight, and well
// below an everyday squat.
const W_LO = 1
const wHi = (unit: WeightUnit) => (unit === 'lb' ? 660 : 300)
// A typed body weight may sit past the slider (a 320 kg lifter is real), but not past any
// person: 9999 saved, drew the chart from -0 to 10,000 and set a goal 9,922 kg away.
const bwMax = (unit: WeightUnit) => (unit === 'lb' ? 1500 : 700)
export const bwTooHeavy = (n: number, unit: WeightUnit) => {
  if (n <= bwMax(unit)) return false
  toast(`That looks too heavy. Keep it at ${fmtNum(bwMax(unit)) + ' ' + unit} or less.`)
  return true
}
interface WeightInputProps {
  value: number
  setValue: (v: number) => void
  unit: WeightUnit
}
export function WeightInput({ value, setValue, unit }: WeightInputProps) {
  const W_HI = wHi(unit)
  const clamp = (x: number) => Math.max(W_LO, Math.min(W_HI, Math.round((x || 0) * 10) / 10))
  const sv = Math.max(W_LO, Math.min(W_HI, value))
  const onSlide = (v: number) => setValue(clamp(v))
  const onType = (v: number) => setValue(v)

  return (
    <>
      <div className={'bwstep ' + stylex.props(styles.bwstep).className}>
        <button
          className={'bw-pm ' + stylex.props(styles.bwPm).className}
          onClick={() => onSlide(value - 0.1)}
          aria-label={`Decrease by ${fmtNum(0.1)}`}
        >
          <Icon name="minus" />
        </button>
        <label className={'bw-read ' + stylex.props(componentStyles.bwRead).className}>
          <NumberField
            fit
            value={value}
            onChange={onType}
            aria-label={`Weight (${unit})`}
            enterKeyHint="done"
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur()
            }}
          />
          <span className="u"> {unit}</span>
        </label>
        <button
          className={'bw-pm ' + stylex.props(styles.bwPm).className}
          onClick={() => onSlide(value + 0.1)}
          aria-label={`Increase by ${fmtNum(0.1)}`}
        >
          <Icon name="plus" />
        </button>
      </div>
      <div className="chips fit" style={{ justifyContent: 'center', margin: '8px 0' }}>
        <button className="chip" onClick={() => onSlide(value - 1)}>
          −1
        </button>
        <button className="chip" onClick={() => onSlide(value - 0.5)}>
          −{fmtNum(0.5)}
        </button>
        <button className="chip" onClick={() => onSlide(value + 0.5)}>
          +{fmtNum(0.5)}
        </button>
        <button className="chip" onClick={() => onSlide(value + 1)}>
          +1
        </button>
      </div>
      <Slider value={sv} min={W_LO} max={W_HI} step={0.5} onChange={onSlide} ariaLabel={`Weight (${unit})`} />
    </>
  )
}

/* ============================ body weight ============================ */
// A weigh-in has a time (#859): a day can hold several, and the profile's daily value
// (Settings → Units, lib/weigh-ins.ts) picks the one the charts and the trend use. `edit` opens
// one weigh-in ({ d, id }) to change; `initial` is a weight an assistant heard (lib/voice.ts).
export interface BwOptions {
  /** The check-in before a workout: locked, with "Start without weighing in". */
  required?: boolean
  /** Gets the saved weight, or null when started without one. */
  onDone?: (w: number | null) => void
  /** A weight to start on (an assistant heard it). */
  initial?: number | string | null
  /** One weigh-in to change. */
  edit?: { d: string; id: string | number }
}
interface BwSheetProps extends BwOptions {
  close: () => void
}
function BwSheet({ required, onDone, close, initial, edit }: BwSheetProps) {
  const st = useStore((s) => s.S)
  const unit = st.unit
  const bw = lastBW(st)
  const editing = useMemo(
    () =>
      edit ? readingsOf(st.bodyweight.find((b) => b.d === edit.d)).find((r) => r.id === String(edit.id)) || null : null,
    [],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const [v, setV] = useState(
    editing ? editing.w : Number(initial) > 0 ? Math.round(Number(initial) * 10) / 10 : bw ? bw.w : 70,
  )
  const [date, setDate] = useState(editing && edit ? edit.d : todayISO())
  // Now for today; another day starts on the time of its first weigh-in, or 08:00. Once picked
  // by hand, the time stays when the date changes.
  const [time, setTime] = useState(editing ? editing.at || DEFAULT_TIME : timeOf(Date.now()))
  const [timeSet, setTimeSet] = useState(!!editing)
  const pickDate = (d: string) => {
    setDate(d)
    if (!timeSet) setTime(defaultTimeFor(st, d, todayISO()))
  }
  const save = () => {
    const n = Math.round((v || 0) * 10) / 10
    if (!n || n <= 0) {
      toast('Enter a valid weight')
      return
    }
    if (bwTooHeavy(n, unit)) return
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > todayISO()) {
      toast('Choose a valid date')
      return
    }
    // The check-in before a workout is now; a weigh-in at the same time of a day corrects it.
    const at = required
      ? timeOf(Date.now())
      : cleanTime(time) || (date === todayISO() ? timeOf(Date.now()) : DEFAULT_TIME)
    update((s) => {
      if (editing && edit) editWeighIn(s, edit.d, edit.id, { d: date, at, w: n })
      else addWeighIn(s, { d: date, at, w: n })
    })
    close()
    if (onDone) onDone(n)
    else toast(editing ? 'Weigh-in updated' : 'Weight saved')
  }
  const recent = useMemo(() => allReadings(st.bodyweight).reverse().slice(0, 3), [st.bodyweight])
  return (
    <>
      {/* This sheet opens `locked` — swipe/backdrop/Escape/Android-back all no-op on it (see
        Modals.solid.tsx) so an accidental tap on "Start" can't be walked back by reflex the way
        every other sheet in the app can. The two buttons below already cover leaving it
        deliberately; this is the same close a normal sheet gets everywhere else, just
        opted back in explicitly instead of by omission. Plain close() — no onDone, no
        nav — so it's a true no-op: the screen underneath is exactly where you left it. */}
      {required ? (
        <div className="row between" style={{ marginBottom: 14 }}>
          <h3 style={{ marginBottom: 0 }}>Quick check-in</h3>
          <button className="iconbtn" aria-label="Cancel" onClick={() => close()}>
            <Icon name="xmark" />
          </button>
        </div>
      ) : (
        <h3>{editing ? 'Edit weigh-in' : 'Log body weight'}</h3>
      )}
      {required ? (
        <div className="muted small">
          Slide or tap to set your weight. We ask before every workout so your curve stays honest.
        </div>
      ) : (
        <div className="row bw-when">
          <label className="measure-date">
            <span>Date</span>
            <DateField value={date} max={todayISO()} onChange={pickDate} label="Date" />
          </label>
          <label className="measure-date bw-time">
            <span>Time</span>
            <input
              type="time"
              className="timef"
              value={time}
              aria-label="Time"
              onChange={(e) => {
                setTime(e.target.value)
                setTimeSet(true)
              }}
            />
          </label>
        </div>
      )}
      <WeightInput value={v} setValue={setV} unit={unit} />
      <div style={{ height: 14 }} />
      <Button variant="primary" onClick={save}>
        {required ? 'Save & start workout' : 'Save'}
      </Button>
      {required && (
        <>
          <div style={{ height: 8 }} />
          <Button
            variant="ghost"
            className="dim"
            onClick={() => {
              close()
              onDone && onDone(null)
            }}
          >
            Start without weighing in
          </Button>
          <div style={{ height: 2 }} />
          <Button variant="ghost" className="dim" icon="swap" onClick={() => closeThenNav(close, '/workout')}>
            Choose a different workout
          </Button>
        </>
      )}
      {!required && !editing && recent.length > 0 && (
        <>
          <h4 className="sec">Recent weigh-ins</h4>
          <div className="list" style={{ gap: 0 }}>
            {recent.map((r) => (
              <WeighInRow key={r.d + '|' + r.id} d={r.d} r={r} unit={unit} />
            ))}
          </div>
          {allReadings(st.bodyweight).length > recent.length && (
            <div className="row" style={{ justifyContent: 'flex-end', marginTop: 6 }}>
              <Button size="sm" variant="ghost" trailingIcon="chevronRight" onClick={weighInsSheet}>
                All weigh-ins
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
export function bwSheet(opts: BwOptions = {}) {
  const h = ui().openSheet((close) => <BwSheet {...opts} close={close} />, { locked: !!opts.required })
  return h
}
