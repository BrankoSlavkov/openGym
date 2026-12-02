/** @jsxImportSource @solidjs/web */
import { For, Show, createSignal, onSettled } from 'solid-js'
import { DEF, useStore, type ProfileState } from '../../store/useStore.ts'
import type { NudgeTone, Reminder } from '../../lib/domain-types.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { localTZ } from '../../lib/format.ts'
import { NUDGE_COPY, NUDGE_TONES, toneOf } from '../../lib/nudge.ts'
import { isOn } from '../../lib/modules.ts'
import { pushSupported } from '../../lib/push.ts'
import { CheckinReminderRow } from '../../components/CheckinReminderRow.solid.tsx'
import { Section, Row, SelectRow, Switch, Button } from '../../components/ui.solid.ts'
import { useUI } from '../../store/useUI.ts'
import { sameSession } from '../../data/session.solid.ts'
import { setPushNotifications, testPushNotification, syncSettingsPush } from '../../data/settings.solid.ts'

// Settings → Reminders: web push, the workout-day reminder and what rides on it.
export default function NotificationsCard() {
  const account = useStore.select((s) => s.user?.id)
  return (
    <Show
      when={pushSupported()}
      fallback={
        <Section title="Notifications">
          <Row icon="bellSlash" iconTint="var(--grey)" title="Not supported in this browser." />
        </Section>
      }
    >
      <For each={[account()]}>{() => <PushCard />}</For>
    </Show>
  )
}

// Your year in openGym (lib/wrapped.ts): one notification on Dec 1, on unless switched off here,
// sent by the server as a web push.
function WrappedNotifyRow() {
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  // Part of the Motivation module (Settings → Modules): with it off there is nothing to notify.
  const on = useStore.select((s) => s.S.wrappedNotify !== false)
  return (
    <Show when={isOn(S(), 'motivation')}>
      <Row
        icon="sparkles"
        iconTint="var(--acc)"
        title="Your year in RepLedger"
        subtitle="One notification on 1 December when your year is ready."
      >
        <Switch
          checked={on()}
          onChange={() =>
            update((s) => {
              s.wrappedNotify = !on()
            })
          }
          aria-label="Your year in RepLedger"
        />
      </Row>
    </Show>
  )
}

// The missed-workout nudge (lib/nudge.js): a switch and its tone, under the reminder they ride
// on — the server sends it with the same push.
function NudgeRows(props: { setReminder: (patch: Partial<Reminder>) => void }) {
  const reminder = useStore.select((s) => s.S.reminder)
  const r = () => reminder() || {}
  return (
    <>
      <Row icon="bell" iconTint="var(--red)" title="Nudge me when I skip a planned workout">
        <Switch
          checked={!!r().nudge}
          onChange={() => props.setReminder({ nudge: !r().nudge })}
          aria-label="Nudge me when I skip a planned workout"
        />
      </Row>
      <Show when={r().nudge}>
        <SelectRow
          icon="chat"
          iconTint="var(--blue)"
          title="Nudge tone"
          value={toneOf(r())}
          onChange={(v) => props.setReminder({ tone: v })}
          options={NUDGE_TONES.map((k) => ({ value: k, label: toneLabel(k), subtitle: NUDGE_COPY[k].title }))}
        />
      </Show>
    </>
  )
}
const toneLabel = (k: NudgeTone) => (k === 'guilt' ? 'Guilt trip' : k === 'drill' ? 'Drill sergeant' : 'Friendly')
const nudgeNote = (S: ProfileState) =>
  S.reminder?.nudge
    ? ' ' +
      'One nudge in the evening of a planned day with nothing logged, between 20:00 and 21:30. After 3 missed days in a row it goes quiet until your next workout.'
    : ''

function PushCard() {
  const reminder = useStore.select((s) => s.S.reminder)
  const S = useStore.select((s) => s.S)
  const update = useStore.getState().update
  const toast = useUI.getState().toast
  const [on, setOn] = createSignal(false)
  const [busy, setBusy] = createSignal(false)

  // "On" means the server holds this browser's subscription, not merely that the browser has
  // one: a row the instance dropped (dead send, rebuilt db.json) left the switch on with nothing
  // ever arriving. syncPushSubscription re-registers on the way; if the server cannot be asked
  // (offline), the browser's side is the best answer available. A server that refused this
  // browser's subscription, even a fresh one, has answered: the switch is off, with its reason.
  onSettled(() => {
    const current = sameSession()
    let gone = false
    syncSettingsPush()
      .then((ok) => {
        if (!gone && current()) setOn(ok)
      })
      .catch((e: unknown) => {
        if (gone || !current()) return
        if (e && typeof e === 'object' && 'refused' in e && e.refused) {
          if (!gone && current()) {
            setOn(false)
            toast(errorInfo(e).message ?? '')
          }
          return
        }
        return navigator.serviceWorker.ready
          .then((reg) => reg.pushManager.getSubscription())
          .then((sub) => {
            if (!gone && current()) setOn(!!sub)
          })
          .catch(() => {})
      })
    return () => {
      gone = true
    }
  })

  const toggle = async (v: boolean) => {
    if (busy()) return
    const current = sameSession()
    setBusy(true)
    try {
      await setPushNotifications(v)
      if (!current()) return
      setOn(v)
      toast(v ? 'Notifications on' : 'Notifications off')
    } catch (e) {
      if (current()) toast(errorInfo(e).message || 'Could not change notification settings')
    } finally {
      if (current()) setBusy(false)
    }
  }
  const test = async () => {
    const current = sameSession()
    try {
      await testPushNotification()
      if (current()) toast('Test sent! Should pop up any second')
    } catch (e) {
      if (current()) toast(errorInfo(e).message || 'Test failed')
    }
  }

  return (
    <>
      <Section
        title="Notifications"
        footer={
          on() && reminder()?.on
            ? "Only sent on days you have a routine planned and haven't logged a workout yet." +
              (reminder()?.tz ? ' ' + `Timezone: ${reminder()?.tz} (auto-detected, updates if you travel).` : '') +
              nudgeNote(S())
            : null
        }
      >
        <Row
          icon="bell"
          iconTint="var(--red)"
          title="Push notifications"
          subtitle="Rest-timer alerts, even if RepLedger is closed."
        >
          <Switch checked={on()} disabled={busy()} onChange={toggle} />
        </Row>
        <Show when={on()}>
          <Row icon="calendar" iconTint="var(--orange)" title="Workout day reminder">
            <Switch
              checked={!!reminder()?.on}
              onChange={() =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), on: !s.reminder?.on, tz: localTZ() }
                })
              }
            />
          </Row>
        </Show>
        <Show when={on() && reminder()?.on}>
          <Row icon="clock" iconTint="var(--purple)" title="Reminder time">
            <input
              type="time"
              class="timef"
              value={reminder()?.time || DEF.reminder.time}
              onChange={(e) =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), time: e.currentTarget.value, tz: localTZ() }
                })
              }
            />
          </Row>
        </Show>
        <Show when={on() && reminder()?.on}>
          <NudgeRows
            setReminder={(patch) =>
              update((s) => {
                s.reminder = { ...(s.reminder || DEF.reminder), ...patch, tz: localTZ() }
              })
            }
          />
        </Show>
        <Show when={on()}>
          <CheckinReminderRow />
        </Show>
        <Show when={on()}>
          <WrappedNotifyRow />
        </Show>
      </Section>
      <Show when={on()}>
        <div style={{ 'margin-top': '-12px', 'margin-bottom': '22px' }}>
          <Button size="sm" icon="bell" onClick={test}>
            Send test notification
          </Button>
        </div>
      </Show>
    </>
  )
}
