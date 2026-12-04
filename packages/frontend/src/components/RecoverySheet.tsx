/** @jsxImportSource @solidjs/web */
import { createMemo, createSignal, For, Show, untrack } from 'solid-js'
import type { RecoveryKind } from '../lib/domain-types.ts'

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO, uid } from '../lib/format.ts'
import { NOTE_MAX } from '../lib/history.ts'
import { createSheetKeyboard } from '../primitives/create-sheet-keyboard.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import {
  RECOVERY_KINDS,
  RECOVERY_LABEL,
  RECOVERY_ICON,
  RECOVERY_PRESETS,
  RECOVERY_MIN_MAX,
  readRecovery,
  withRecovery,
} from '../lib/recovery-sessions.ts'
import DateField from './DateField.solid.tsx'
import Icon from './Icon.solid.tsx'
import { Button, Stepper } from './ui.solid.ts'

import type { LogOptions } from './ActivitySheet.solid.tsx'

// Recovery sessions (lib/recovery-sessions.js): the sauna, the ice bath, the massage. Two taps:
// what it was and how long, the day and a note if you like. Opened from History, a day in the
// calendar and the journal; an existing one opens here to edit or remove.

function RecoveryLog(props: LogOptions & { close: () => void }) {
  const entries = useStore.select((s) => s.S.recoverySessions)
  const update = useStore.getState().update
  const toast = useUI.getState().toast
  const had = createMemo(() => (props.id ? readRecovery(entries()?.[props.id]) : null))
  const first = untrack(had)
  const [kind, setKind] = createSignal(first?.kind || 'sauna')
  const [min, setMin] = createSignal(first?.min || (RECOVERY_PRESETS[first?.kind || 'sauna'][1] ?? 15))
  const [d, setD] = createSignal(first?.d || untrack(() => props.day) || todayISO())
  const [note, setNote] = createSignal(first?.note || '')
  let noteRef: HTMLTextAreaElement | undefined
  const onNoteFocus = createSheetKeyboard(() => noteRef)
  const pickKind = (k: RecoveryKind) => {
    // A preset of the old kind becomes the middle one of the new; a typed duration stays.
    const middle = RECOVERY_PRESETS[k][1]
    if (middle != null && RECOVERY_PRESETS[kind()].includes(min())) setMin(middle)
    setKind(k)
  }
  const save = () => {
    if (!(min() >= 1) || d() > todayISO()) return
    const edited = !!had()
    update((s) => {
      s.recoverySessions = withRecovery(s.recoverySessions, props.id || uid(), {
        d: d(),
        kind: kind(),
        min: min(),
        note: note().trim().slice(0, NOTE_MAX),
      })
    })
    props.close()
    toast(edited ? 'Saved' : `${RECOVERY_LABEL[kind()]} logged. Your muscles say thanks.`)
  }
  const remove = () => {
    const id = props.id
    if (id == null) return
    update((s) => {
      s.recoverySessions = withRecovery(s.recoverySessions, id, null)
    })
    props.close()
    toast('Recovery session removed')
  }
  return (
    <>
      <h3>{had() ? 'Edit recovery' : 'Log recovery'}</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Sauna, ice bath, massage: the work between the workouts. It shows in your history, not in your sets.
      </div>
      <div
        class="chips rec-kinds"
        role="radiogroup"
        aria-label="Kind"
        style={{ margin: '0 0 12px', 'flex-wrap': 'wrap' }}
      >
        <For each={RECOVERY_KINDS}>
          {(k) => (
            <button
              type="button"
              role="radio"
              aria-checked={kind() === k ? 'true' : 'false'}
              class={'chip nocap ichip' + (kind() === k ? ' on' : '')}
              onClick={() => pickKind(k)}
            >
              <Icon name={RECOVERY_ICON[k]} />
              {RECOVERY_LABEL[k]}
            </button>
          )}
        </For>
      </div>
      <div class="small muted" style={{ 'margin-bottom': '6px' }}>
        How long
      </div>
      <div class="row" style={{ gap: '8px', 'align-items': 'center', 'flex-wrap': 'wrap', 'margin-bottom': '12px' }}>
        <For each={RECOVERY_PRESETS[kind()]}>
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
          max={RECOVERY_MIN_MAX}
          step={1}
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

/** Log a new recovery session (on `day`, else today), or edit the one with `id`. */
export const recoverySheet = ({ id = null, day = null }: LogOptions = {}) =>
  openSolidSheet((close) => <RecoveryLog id={id} day={day} close={close} />)
