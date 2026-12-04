/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, uid } from '../lib/format.ts'
import { NOTE_MAX } from '../lib/history.ts'
import { createSheetKeyboard } from '../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import {
  SPORTS,
  SPORT_LABEL,
  SPORT_ICON,
  SPORT_PRESETS,
  ACTIVITY_MIN_MAX,
  readActivity,
  withActivity,
} from '../lib/activities.ts'
import DateField from './DateField.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button, Stepper } from './ui.solid.ts'

export type LogOptions = { id?: string | null; day?: string | null }

// Activities (lib/activities.ts): a run, a ride, a padel match. This sheet logs one by hand and
// opens an existing one to fix or remove. Opened from History and a day in the calendar.

function ActivityLog(props: LogOptions & { close: () => void }) {
  const entries = useStore.select((s) => s.S.activities)
  const update = useStore.getState().update
  const toast = useUI.getState().toast
  const had = createMemo(() => (props.id ? readActivity(entries()?.[props.id]) : null))
  const first = untrack(had)
  const [sport, setSport] = createSignal(first?.sport || 'run')
  const [min, setMin] = createSignal(first?.min || (SPORT_PRESETS[1] ?? 60))
  const [d, setD] = createSignal(first?.d || untrack(() => props.day) || todayISO())
  const [note, setNote] = createSignal(first?.note || '')
  let noteRef: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteRef)
  const save = () => {
    if (!(min() >= 1) || d() > todayISO()) return
    const edited = !!had()
    update((s) => {
      s.activities = withActivity(s.activities, props.id || 'm' + uid(), {
        ...(had() || {}),
        d: d(),
        sport: sport(),
        min: min(),
        note: note().trim().slice(0, NOTE_MAX),
      })
    })
    props.close()
    toast(edited ? 'Saved' : `${SPORT_LABEL[sport()]} logged. Your legs have opinions.`)
  }
  const remove = () => {
    const id = props.id
    if (id == null) return
    update((s) => {
      s.activities = withActivity(s.activities, id, null)
    })
    props.close()
    toast('Activity removed')
  }
  return (
    <>
      <h3>{had() ? 'Edit activity' : 'Log an activity'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Sport outside the gym. It shows in your history and calendar and tires the muscles it used, but adds no sets.
      </div>
      <div
        class="chips rec-kinds"
        role="radiogroup"
        aria-label="Sport"
        style={{ margin: '0 0 12px', 'flex-wrap': 'wrap' }}
      >
        <For each={SPORTS}>
          {(k) => (
            <button
              type="button"
              role="radio"
              aria-checked={sport() === k ? 'true' : 'false'}
              class={'chip nocap ichip' + (sport() === k ? ' on' : '')}
              onClick={() => setSport(k)}
            >
              <Icon name={SPORT_ICON[k]} />
              {SPORT_LABEL[k]}
            </button>
          )}
        </For>
      </div>
      <div class="small muted" style={{ 'margin-bottom': '6px' }}>
        How long
      </div>
      <div class="row" style={{ gap: '8px', 'align-items': 'center', 'flex-wrap': 'wrap', 'margin-bottom': '12px' }}>
        <For each={SPORT_PRESETS}>
          {(m) => (
            <button
              type="button"
              class={'chip nocap' + (min() === m ? ' on' : '')}
              aria-pressed={min() === m ? 'true' : 'false'}
              onClick={() => setMin(m)}
            >
              {`${m} min`}
            </button>
          )}
        </For>
        <Stepper
          value={min()}
          min={1}
          max={ACTIVITY_MIN_MAX}
          step={5}
          decimal={false}
          onChange={setMin}
          unit="min"
          ariaLabel="Minutes"
        />
      </div>
      <label class="measure-date">
        <span>Date</span>
        <DateField value={d()} max={todayISO()} onChange={setD} label="Date" />
      </label>
      <textarea
        ref={(el) => (noteRef = el)}
        class="input"
        rows={2}
        maxlength={NOTE_MAX}
        value={note()}
        placeholder="How was it? (optional)"
        onFocus={onNoteFocus}
        onInput={(e) => setNote(e.currentTarget.value)}
      />
      <div style={{ height: '16px' }} />
      <Button variant="primary" icon="check" onClick={save} disabled={!(min() >= 1)}>
        Save
      </Button>
      <Show when={had()}>
        <div style={{ height: '8px' }} />
        <Button variant="ghost" icon="trash" onClick={remove}>
          Remove
        </Button>
      </Show>
    </>
  )
}

/** Log a new activity (on `day`, else today), or open the one with `id`. */
export const activitySheet = ({ id = null, day = null }: LogOptions = {}) =>
  openSolidSheet((close) => <ActivityLog id={id} day={day} close={close} />)
