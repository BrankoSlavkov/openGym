/** @jsxImportSource @solidjs/web */
import { SettingsSession } from './SettingsSession.solid.tsx'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { For, Show, createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { todayISO } from '../lib/format.ts'

import { enabledMeasurementFields, BP_KEY } from '../lib/measurements.ts'
import { reminderOf, withReminder, checkinLabel, EVERY_CHOICES } from '../lib/checkin-reminder.ts'
import { isOn } from '../lib/modules.ts'
import { Button, Row, Section, SelectRow, Switch } from './ui.solid.ts'
import type { AppState, CheckinReminder as Reminder } from '../lib/domain-types.ts'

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
function reminderKeys(S: AppState) {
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

const everyLabel = (d: number) =>
  d === 7 ? 'Every week' : d === 14 ? 'Every 2 weeks' : d === 28 ? 'Every 4 weeks' : `Every ${d} days`

function CheckinReminder(props: { close: () => void }) {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const r = createMemo(() => reminderOf(S()))
  const save = (patch: Reminder) => {
    update((s) => {
      s.checkinReminder = { ...withReminder(s, patch), tz: zone() }
    })
  }
  const setEvery = (key: string, every: number) => {
    const items = { ...r().items }
    if (!every) delete items[key]
    else items[key] = { every, since: items[key]?.since || todayISO() }
    save({ items, ...(every && !r().on ? { on: true } : {}) })
  }
  const keys = createMemo(() => reminderKeys(S()))
  const choices = [{ value: 0, label: 'Off' }, ...EVERY_CHOICES.map((d) => ({ value: d, label: everyLabel(d) }))]
  const anySet = () => Object.keys(r().items).length > 0
  return (
    <>
      <h3>Check-in reminders</h3>
      <div class="muted small" style={{ 'margin-bottom': '12px' }}>
        Pick how often for each one. On a day something is due you get one notification for all of it, not a pile of
        pings.
      </div>
      <div class="sect-b" style={{ 'margin-bottom': '14px' }}>
        <Row icon="bell" iconTint="var(--orange)" title="Remind me">
          <Switch
            checked={r().on}
            onChange={(on) =>
              save({
                on,
                ...(on && !anySet()
                  ? {
                      items: {
                        photos: { every: 28, since: todayISO() },
                        ...(isOn(S(), 'body') ? { weight: { every: 7, since: todayISO() } } : {}),
                      },
                    }
                  : {}),
              })
            }
            aria-label="Remind me"
          />
        </Row>
        <Show when={r().on}>
          <Row
            icon="clock"
            iconTint="var(--purple)"
            title="Time"
            subtitle="Mornings work best: same time, before breakfast."
          >
            <input
              type="time"
              class="timef"
              value={r().time}
              aria-label="Time"
              onChange={(e) => e.currentTarget.value && save({ time: e.currentTarget.value })}
            />
          </Row>
        </Show>
      </div>
      <Show when={r().on}>
        <Section title="What and how often">
          <For each={keys()}>
            {(k) => {
              const label = createMemo(() => checkinLabel(S(), k))
              const cur = () => r().items[k]?.every || 0
              return (
                <Show when={label()} keyed>
                  {(title) => (
                    <SelectRow
                      title={title}
                      sheetTitle={title}
                      value={cur()}
                      options={
                        choices.some((c) => c.value === cur())
                          ? choices
                          : [...choices, { value: cur(), label: everyLabel(cur()) }]
                      }
                      onChange={(v) => setEvery(k, Number(v) || 0)}
                    />
                  )}
                </Show>
              )
            }}
          </For>
        </Section>
      </Show>
      <Show when={r().on}>
        <div class="muted small" style={{ margin: '4px 4px 14px', 'line-height': '1.45' }}>
          Arrives as a browser notification when notifications are on (Settings → Notifications) and you are signed in
          to a server. Log the thing and that reminder resets.
        </div>
      </Show>
      <Button variant="primary" onClick={props.close}>
        Done
      </Button>
    </>
  )
}

export const checkinReminderSheet = () =>
  openSolidSheet((close) => (
    <SettingsSession close={close}>
      <CheckinReminder close={close} />
    </SettingsSession>
  ))
