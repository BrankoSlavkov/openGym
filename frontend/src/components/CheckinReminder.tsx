// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'

import { enabledMeasurementFields, BP_KEY } from '../lib/measurements.ts'
import { reminderOf, withReminder, checkinLabel, EVERY_CHOICES } from '../lib/checkin-reminder.ts'
import { isOn } from '../lib/modules.ts'
import { Button, Row, Section, SelectRow, Switch } from './ui.tsx'

// Check-in reminders (lib/checkin-reminder.js): one interval per thing you track, one time of day,
// one notification for whatever is due that morning. Body measurements → the bell, Progress photos
// → the bell, Settings → Notifications → Check-in reminders.

const zone = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined
  } catch {
    return undefined
  }
}

/** The things one can be reminded of here, in the order the sheet lists them. */
function reminderKeys(S) {
  const keys = []
  if (isOn(S, 'body')) keys.push('weight')
  for (const f of enabledMeasurementFields(S)) {
    if (f.pair) {
      if (!keys.includes(BP_KEY)) keys.push(BP_KEY)
      continue
    }
    keys.push(f.key)
  }
  keys.push('photos')
  // One set for something you no longer show stays listed, so it can be switched off.
  for (const k of Object.keys(reminderOf(S).items)) if (!keys.includes(k)) keys.push(k)
  return keys
}

const everyLabel = (d) =>
  d === 7 ? 'Every week' : d === 14 ? 'Every 2 weeks' : d === 28 ? 'Every 4 weeks' : `Every ${d} days`

function CheckinReminder({ close }) {
  const S = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const r = reminderOf(S)
  const save = (patch) => {
    update((s) => {
      s.checkinReminder = { ...withReminder(s, patch), tz: zone() }
    })
    // On the phones the notifications are queued right away, asking for permission once.
  }
  const setEvery = (key, every) => {
    const items = { ...r.items }
    if (!every) delete items[key]
    else items[key] = { every, since: items[key]?.since || todayISO() }
    save({ items, ...(every && !r.on ? { on: true } : {}) })
  }
  const keys = reminderKeys(S)
  const choices = [{ value: 0, label: 'Off' }, ...EVERY_CHOICES.map((d) => ({ value: d, label: everyLabel(d) }))]
  const anySet = Object.keys(r.items).length > 0
  return (
    <>
      <h3>Check-in reminders</h3>
      <div className="muted small" style={{ marginBottom: 12 }}>
        Pick how often for each one. On a day something is due you get one notification for all of it, not a pile of
        pings.
      </div>
      <div className="sect-b" style={{ marginBottom: 14 }}>
        <Row icon="bell" iconTint="var(--orange)" title="Remind me">
          <Switch
            checked={r.on}
            onChange={(on) =>
              save({
                on,
                ...(on && !anySet
                  ? {
                      items: {
                        photos: { every: 28, since: todayISO() },
                        ...(isOn(S, 'body') ? { weight: { every: 7, since: todayISO() } } : {}),
                      },
                    }
                  : {}),
              })
            }
            aria-label="Remind me"
          />
        </Row>
        {r.on && (
          <Row
            icon="clock"
            iconTint="var(--purple)"
            title="Time"
            subtitle="Mornings work best: same time, before breakfast."
          >
            <input
              type="time"
              className="timef"
              value={r.time}
              aria-label="Time"
              onChange={(e) => e.target.value && save({ time: e.target.value })}
            />
          </Row>
        )}
      </div>
      {r.on && (
        <Section title="What and how often">
          {keys.map((k) => {
            const label = checkinLabel(S, k)
            if (!label) return null
            const cur = r.items[k]?.every || 0
            return (
              <SelectRow
                key={k}
                title={label}
                sheetTitle={label}
                value={cur}
                options={
                  choices.some((c) => c.value === cur) ? choices : [...choices, { value: cur, label: everyLabel(cur) }]
                }
                onChange={(v) => setEvery(k, Number(v) || 0)}
              />
            )
          })}
        </Section>
      )}
      {r.on && (
        <div className="muted small" style={{ margin: '4px 4px 14px', lineHeight: 1.45 }}>
          Arrives as a browser notification when notifications are on (Settings → Notifications) and you are signed in
          to a server. Log the thing and that reminder resets.
        </div>
      )}
      <Button variant="primary" onClick={close}>
        Done
      </Button>
    </>
  )
}

const checkinReminderSheet = () => useUI.getState().openSheet((close) => <CheckinReminder close={close} />)

/** The row in Settings → Notifications. */
export function CheckinReminderRow() {
  const S = useStore((s) => s.S)
  const r = reminderOf(S)
  const on = r.on && Object.keys(r.items).length > 0
  return (
    <Row
      icon={on ? 'bell' : 'bellSlash'}
      iconTint="var(--orange)"
      title="Check-in reminders"
      accessory="chevron"
      value={on ? 'On' : 'Off'}
      onClick={checkinReminderSheet}
    />
  )
}
