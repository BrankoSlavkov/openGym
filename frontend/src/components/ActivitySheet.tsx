// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { useRef, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { fmtDate, fmtNum, todayISO, uid } from '../lib/format.ts'
import { NOTE_MAX } from '../lib/history.ts'
import { tappable, useSheetKeyboard } from '../lib/use-sheet-keyboard.ts'
import {
  SPORTS,
  SPORT_LABEL,
  SPORT_ICON,
  SPORT_PRESETS,
  ACTIVITY_MIN_MAX,
  activitiesOf,
  withActivity,
  activityName,
} from '../lib/activities.ts'
import DateField from './DateField.tsx'
import Icon from './Icon.tsx'
import { Button, Stepper } from './ui.tsx'

// Activities (lib/activities.js): a run, a ride, a padel match. They arrive from an import, or
// this sheet logs one by hand and opens an existing one to fix or remove. Opened from History and a day in the calendar.

const SOURCE_LINE = {
  hc: 'From Health Connect',
  ah: 'From Apple Health',
  import: 'From an import',
  or: 'From openRunning',
}

// Distances in the profile's unit: km, or miles next to lb.
const MI = 1.609344
const distText = (S, km) =>
  S?.unit === 'lb' ? `${fmtNum(Math.round((km / MI) * 10) / 10)} mi` : `${fmtNum(Math.round(km * 10) / 10)} km`

function ActivityLog({ id = null, day = null, close }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const toast = useUI((s) => s.toast)
  const had = id ? activitiesOf(S).find((a) => a.id === id) : null
  const [sport, setSport] = useState(had?.sport || 'run')
  const [min, setMin] = useState(had?.min || SPORT_PRESETS[1])
  const [d, setD] = useState(had?.d || day || todayISO())
  const [note, setNote] = useState(had?.note || '')
  const noteRef = useRef(null)
  const onNoteFocus = useSheetKeyboard(noteRef)
  const save = () => {
    if (!(min >= 1) || d > todayISO()) return
    update((s) => {
      s.activities = withActivity(s.activities, id || 'm' + uid(), {
        ...(had || {}),
        d,
        sport,
        min,
        note: note.trim().slice(0, NOTE_MAX),
        src: had?.src || 'manual',
      })
    })
    close()
    toast(had ? 'Saved' : `${SPORT_LABEL[sport]} logged. Your legs have opinions.`)
  }
  const remove = () => {
    update((s) => {
      s.activities = withActivity(s.activities, id, null)
    })
    close()
    toast('Activity removed')
  }
  return (
    <>
      <h3>{had ? 'Edit activity' : 'Log an activity'}</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        {had && SOURCE_LINE[had.src] ? SOURCE_LINE[had.src] + '. ' : ''}
        Sport outside the gym. It shows in your history and calendar and tires the muscles it used, but adds no sets.
      </div>
      <div
        className="chips rec-kinds"
        role="radiogroup"
        aria-label="Sport"
        style={{ margin: '0 0 12px', flexWrap: 'wrap' }}
      >
        {SPORTS.map((k) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={sport === k}
            className={'chip nocap ichip' + (sport === k ? ' on' : '')}
            onClick={() => setSport(k)}
          >
            <Icon name={SPORT_ICON[k]} />
            {SPORT_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="small muted" style={{ marginBottom: 6 }}>
        How long
      </div>
      <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 12 }}>
        {SPORT_PRESETS.map((m) => (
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
          max={ACTIVITY_MIN_MAX}
          step={5}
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

/** Log a new activity (on `day`, else today), or open the one with `id`. */
export const activitySheet = ({ id = null, day = null } = {}) =>
  useUI.getState().openSheet((close) => <ActivityLog id={id} day={day} close={close} />)

/** One activity as a list row, the way History lists a workout. */
export function ActivityRow({ a, showDate = true }) {
  const S = useStore((s) => s.S)
  return (
    <div className="item act-row" data-activity={a.id} {...tappable(() => activitySheet({ id: a.id }))}>
      <span
        className="lrow-i act-i"
        aria-hidden="true"
        style={{ width: 34, height: 34, borderRadius: 8, fontSize: 19 }}
      >
        <Icon name={SPORT_ICON[a.sport] || 'flag'} />
      </span>
      <div className="grow">
        <div className="tt">{activityName(a)}</div>
        <div className="ss">
          {[showDate ? fmtDate(a.d, true) : null, `${a.min} min`, a.km ? distText(S, a.km) : null, a.note]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <Icon name="chevronRight" className="chev" />
    </div>
  )
}
