/** @jsxImportSource @solidjs/web */
/* ============================ body weight ============================ */
// A weigh-in has a time (#859): a day can hold several, and the profile's daily value
// (Settings → Units, lib/weigh-ins.ts) picks the one the charts and the trend use. `edit` opens
// one weigh-in ({ d, id }) to change; `initial` is a weight an assistant heard (lib/voice.ts).
// migration-plan.md, B2; was BwSheet.tsx.
import { createMemo, createSignal, Show, untrack } from 'solid-js'
import { todayISO } from '../../lib/format.ts'
import { lastBW } from '../../lib/history.ts'
import { closeThenNav } from '../../lib/nav.ts'
import {
  addWeighIn,
  allReadings,
  cleanTime,
  DEFAULT_TIME,
  defaultTimeFor,
  editWeighIn,
  readingsOf,
  timeOf,
} from '../../lib/weigh-ins.ts'
import { openSolidSheet } from '../../shell/solid-sheet.ts'
import { useStore } from '../../store/useStore.ts'
import Button from '../Button.solid.tsx'
import Icon from '../Icon.solid.tsx'
import BwRecent from './bw/BwRecent.solid.tsx'
import BwWhen from './bw/BwWhen.solid.tsx'
import { bwTooHeavy } from './shared/body-weight.ts'
import { S, toast, update } from './shared/store.ts'
import WeightInput from './WeightInput.solid.tsx'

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

function BwSheet(props: BwOptions & { close: () => void }) {
  const unit = useStore.select((s) => s.S.unit)
  const bodyweight = useStore.select((s) => s.S.bodyweight)
  // The weigh-in being changed and the weight to start on, read once as the sheet opens.
  const { edit, editing, initial } = untrack(() => {
    const st = S()
    const edit = props.edit
    const editing = edit
      ? readingsOf(st.bodyweight.find((b) => b.d === edit.d)).find((r) => r.id === String(edit.id)) || null
      : null
    const bw = lastBW(st)
    const n = Number(props.initial)
    return { edit, editing, initial: editing ? editing.w : n > 0 ? Math.round(n * 10) / 10 : bw ? bw.w : 70 }
  })
  const [v, setV] = createSignal(initial)
  const [date, setDate] = createSignal(editing && edit ? edit.d : todayISO())
  // Now for today; another day starts on the time of its first weigh-in, or 08:00. Once picked
  // by hand, the time stays when the date changes.
  const [time, setTime] = createSignal(editing ? editing.at || DEFAULT_TIME : timeOf(Date.now()))
  let timeSet = !!editing
  const pickDate = (d: string) => {
    setDate(d)
    if (!timeSet) setTime(defaultTimeFor(S(), d, todayISO()))
  }
  const save = () => {
    const n = Math.round((v() || 0) * 10) / 10
    if (!n || n <= 0) {
      toast('Enter a valid weight')
      return
    }
    if (bwTooHeavy(n, unit())) return
    const d = date()
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d > todayISO()) {
      toast('Choose a valid date')
      return
    }
    // The check-in before a workout is now; a weigh-in at the same time of a day corrects it.
    const at = props.required
      ? timeOf(Date.now())
      : cleanTime(time()) || (d === todayISO() ? timeOf(Date.now()) : DEFAULT_TIME)
    update((s) => {
      if (editing && edit) editWeighIn(s, edit.d, edit.id, { d, at, w: n })
      else addWeighIn(s, { d, at, w: n })
    })
    props.close()
    if (props.onDone) props.onDone(n)
    else toast(editing ? 'Weigh-in updated' : 'Weight saved')
  }
  const readings = createMemo(() => allReadings(bodyweight()))
  const recent = createMemo(() => readings().slice().reverse().slice(0, 3))
  return (
    <>
      {/* This sheet opens `locked` — swipe/backdrop/Escape/Android-back all no-op on it (see
        Modals.solid.tsx) so an accidental tap on "Start" can't be walked back by reflex the way
        every other sheet in the app can. The two buttons below already cover leaving it
        deliberately; this is the same close a normal sheet gets everywhere else, just
        opted back in explicitly instead of by omission. Plain close() — no onDone, no
        nav — so it's a true no-op: the screen underneath is exactly where you left it. */}
      <Show when={props.required} fallback={<h3>{editing ? 'Edit weigh-in' : 'Log body weight'}</h3>}>
        <div class="row between" style={{ 'margin-bottom': '14px' }}>
          <h3 style={{ 'margin-bottom': '0' }}>Quick check-in</h3>
          <button class="iconbtn" aria-label="Cancel" onClick={() => props.close()}>
            <Icon name="xmark" />
          </button>
        </div>
      </Show>
      <Show
        when={props.required}
        fallback={
          <BwWhen
            date={date()}
            time={time()}
            onDate={pickDate}
            onTime={(t) => {
              setTime(t)
              timeSet = true
            }}
          />
        }
      >
        <div class="muted small">
          Slide or tap to set your weight. We ask before every workout so your curve stays honest.
        </div>
      </Show>
      <WeightInput value={v()} setValue={(n) => setV(n)} unit={unit()} />
      <div style={{ height: '14px' }} />
      <Button variant="primary" onClick={save}>
        {props.required ? 'Save & start workout' : 'Save'}
      </Button>
      <Show when={props.required}>
        <div style={{ height: '8px' }} />
        <Button
          variant="ghost"
          class="dim"
          onClick={() => {
            props.close()
            props.onDone?.(null)
          }}
        >
          Start without weighing in
        </Button>
        <div style={{ height: '2px' }} />
        <Button variant="ghost" class="dim" icon="swap" onClick={() => closeThenNav(props.close, '/workout')}>
          Choose a different workout
        </Button>
      </Show>
      <Show when={!props.required && !editing && recent().length > 0}>
        <BwRecent recent={recent()} more={readings().length > recent().length} unit={unit()} />
      </Show>
    </>
  )
}

export function bwSheet(opts: BwOptions = {}) {
  return openSolidSheet((close) => <BwSheet {...opts} close={close} />, { locked: !!opts.required })
}
