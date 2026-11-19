import { useRef, useState } from 'react'
import type { RecoveryKind } from '../lib/domain-types.ts'

import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, todayISO, uid } from '../lib/format.ts'
import { NOTE_MAX } from '../lib/history.ts'
import { tappable, useSheetKeyboard } from '../lib/use-sheet-keyboard.ts'
import {
  RECOVERY_KINDS,
  RECOVERY_LABEL,
  RECOVERY_ICON,
  RECOVERY_PRESETS,
  RECOVERY_MIN_MAX,
  recoverySessionsOf,
  withRecovery,
  recoveryLine,
} from '../lib/recovery-sessions.ts'
import DateField from './DateField.tsx'
import Icon from './Icon.tsx'
import { Button, Stepper } from './ui.tsx'

type LogOptions = { id?: string | null; day?: string | null }

// Recovery sessions (lib/recovery-sessions.js): the sauna, the ice bath, the massage. Two taps:
// what it was and how long, the day and a note if you like. Opened from History, a day in the
// calendar and the journal; an existing one opens here to edit or remove.

function RecoveryLog({ id = null, day = null, close }: LogOptions & { close: () => void }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  const had = id ? recoverySessionsOf(S).find((r) => r.id === id) : null
  const [kind, setKind] = useState(had?.kind || 'sauna')
  const [min, setMin] = useState(had?.min || (RECOVERY_PRESETS[had?.kind || 'sauna'][1] ?? 15))
  const [d, setD] = useState(had?.d || day || todayISO())
  const [note, setNote] = useState(had?.note || '')
  const noteRef = useRef(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const pickKind = (k: RecoveryKind) => {
    setKind(k)
    // A preset of the old kind becomes the middle one of the new; a typed duration stays.
    const middle = RECOVERY_PRESETS[k][1]
    if (middle != null && RECOVERY_PRESETS[kind].includes(min)) setMin(middle)
  }
  const save = () => {
    if (!(min >= 1) || d > todayISO()) return
    update((s) => {
      s.recoverySessions = withRecovery(s.recoverySessions, id || uid(), {
        d,
        kind,
        min,
        note: note.trim().slice(0, NOTE_MAX),
      })
    })
    close()
    toast(had ? 'Saved' : `${RECOVERY_LABEL[kind]} logged. Your muscles say thanks.`)
  }
  const remove = () => {
    if (id == null) return
    update((s) => {
      s.recoverySessions = withRecovery(s.recoverySessions, id, null)
    })
    close()
    toast('Recovery session removed')
  }
  return (
    <>
      <h3>{had ? 'Edit recovery' : 'Log recovery'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Sauna, ice bath, massage: the work between the workouts. It shows in your history, not in your sets.
      </div>
      <div
        className="chips rec-kinds"
        role="radiogroup"
        aria-label="Kind"
        style={{ margin: '0 0 12px', flexWrap: 'wrap' }}
      >
        {RECOVERY_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={kind === k}
            className={'chip nocap ichip' + (kind === k ? ' on' : '')}
            onClick={() => pickKind(k)}
          >
            <Icon name={RECOVERY_ICON[k]} />
            {RECOVERY_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ marginBottom: 6 }}>
        How long
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {RECOVERY_PRESETS[kind].map((m) => (
          <button
            key={m}
            type="button"
            className={'chip nocap' + (min === m ? ' on' : '')}
            aria-pressed={min === m}
            onClick={() => setMin(m)}
          >
            {`${m} min`}
          </button>
        ))}
        <Stepper
          value={min}
          min={1}
          max={RECOVERY_MIN_MAX}
          step={1}
          decimal={false}
          onChange={setMin}
          unit="min"
          ariaLabel="Minutes"
        />
      </div>
      <label className="measure-date">
        <span>Date</span>
        <DateField value={d} max={todayISO()} onChange={setD} label="Date" />
      </label>
      <textarea
        ref={noteRef}
        className="input"
        rows={2}
        maxLength={NOTE_MAX}
        value={note}
        placeholder="How was it? (optional)"
        onFocus={onNoteFocus}
        onChange={(e) => setNote(e.target.value)}
      />
      <div style={{ height: 16 }} />
      <Button variant="primary" icon="check" onClick={save} disabled={!(min >= 1)}>
        Save
      </Button>
      {had && (
        <>
          <div style={{ height: 8 }} />
          <Button variant="ghost" icon="trash" onClick={remove}>
            Remove
          </Button>
        </>
      )}
    </>
  )
}

/** Log a new recovery session (on `day`, else today), or edit the one with `id`. */
export const recoverySheet = ({ id = null, day = null }: LogOptions = {}) =>
  useUI.getState().openSheet((close) => <RecoveryLog id={id} day={day} close={close} />)

/** One session as a list row, the way History lists a workout. */
export function RecoveryRow({ r, showDate = true }: { r: ReturnType<typeof recoverySessionsOf>[number]; showDate?: boolean }) {
  return (
    <div className="item rec-row" {...tappable(() => recoverySheet({ id: r.id }))}>
      <span
        className="lrow-i rec-i"
        aria-hidden="true"
        style={{ width: 34, height: 34, borderRadius: 8, fontSize: 19 }}
      >
        <Icon name={RECOVERY_ICON[r.kind]} />
      </span>
      <div className="grow">
        <div className="tt">{RECOVERY_LABEL[r.kind]}</div>
        <div className="ss">
          {[showDate ? fmtDate(r.d, true) : null, `${r.min} min`, r.note].filter(Boolean).join(' · ')}
        </div>
      </div>
      <Icon name="chevronRight" className="chev" />
    </div>
  )
}

export { recoveryLine }
