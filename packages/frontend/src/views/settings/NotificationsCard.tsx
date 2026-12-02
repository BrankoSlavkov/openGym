import { useEffect, useState } from 'react'
import { DEF, type ProfileState } from '../../store/useStore.ts'
import type { NudgeTone, Reminder } from '../../lib/domain-types.ts'
import { errorInfo } from '../../lib/error-info.ts'
import { localTZ } from '../../lib/format.ts'
import { NUDGE_COPY, NUDGE_TONES, toneOf } from '../../lib/nudge.ts'
import { isOn } from '../../lib/modules.ts'
import { pushSupported, enablePush, disablePush, sendTestPush, syncPushSubscription } from '../../lib/push.ts'
import { CheckinReminderRow } from '../../components/CheckinReminder.tsx'
import { Section, Row, SelectRow, Switch, Button } from '../../components/ui.tsx'
import type { ProfileProps, ProfileToastProps } from './page-props.ts'

// Settings → Reminders: web push, the workout-day reminder and what rides on it.
export function NotificationsCard({ S, update, toast }: ProfileToastProps) {
  return <PushCard S={S} update={update} toast={toast} />
}

// Your year in openGym (lib/wrapped.ts): one notification on Dec 1, on unless switched off here,
// sent by the server as a web push.
function WrappedNotifyRow({ S, update }: ProfileProps) {
  // Part of the Motivation module (Settings → Modules): with it off there is nothing to notify.
  if (!isOn(S, 'motivation')) return null
  const on = S.wrappedNotify !== false
  return (
    <Row
      icon="sparkles"
      iconTint="var(--acc)"
      title="Your year in RepLedger"
      subtitle="One notification on 1 December when your year is ready."
    >
      <Switch
        checked={on}
        onChange={() =>
          update((s) => {
            s.wrappedNotify = !on
          })
        }
        aria-label="Your year in RepLedger"
      />
    </Row>
  )
}

// The missed-workout nudge (lib/nudge.js): a switch and its tone, under the reminder they ride
// on — the server sends it with the same push.
function NudgeRows({ S, setReminder }: { S: ProfileState; setReminder: (patch: Partial<Reminder>) => void }) {
  const r = S.reminder || {}
  return (
    <>
      <Row icon="bell" iconTint="var(--red)" title="Nudge me when I skip a planned workout">
        <Switch
          checked={!!r.nudge}
          onChange={() => setReminder({ nudge: !r.nudge })}
          aria-label="Nudge me when I skip a planned workout"
        />
      </Row>
      {r.nudge && (
        <SelectRow
          icon="chat"
          iconTint="var(--blue)"
          title="Nudge tone"
          value={toneOf(r)}
          onChange={(v) => setReminder({ tone: v })}
          options={NUDGE_TONES.map((k) => ({ value: k, label: toneLabel(k), subtitle: NUDGE_COPY[k].title }))}
        />
      )}
    </>
  )
}
const toneLabel = (k: NudgeTone) => (k === 'guilt' ? 'Guilt trip' : k === 'drill' ? 'Drill sergeant' : 'Friendly')
const nudgeNote = (S: ProfileState) =>
  S.reminder?.nudge
    ? ' ' +
      'One nudge in the evening of a planned day with nothing logged, between 20:00 and 21:30. After 3 missed days in a row it goes quiet until your next workout.'
    : ''

function PushCard({ S, update, toast }: ProfileToastProps) {
  const [on, setOn] = useState(false)
  const [busy, setBusy] = useState(false)
  const supported = pushSupported()

  // "On" means the server holds this browser's subscription, not merely that the browser has
  // one: a row the instance dropped (dead send, rebuilt db.json) left the switch on with nothing
  // ever arriving. syncPushSubscription re-registers on the way; if the server cannot be asked
  // (offline), the browser's side is the best answer available. A server that refused this
  // browser's subscription, even a fresh one, has answered: the switch is off, with its reason.
  useEffect(() => {
    if (!supported) return
    let gone = false
    syncPushSubscription()
      .then((ok) => {
        if (!gone) setOn(ok)
      })
      .catch((e: unknown) => {
        if (e && typeof e === 'object' && 'refused' in e && e.refused) {
          if (!gone) {
            setOn(false)
            toast(errorInfo(e).message ?? '')
          }
          return
        }
        return navigator.serviceWorker.ready
          .then((reg) => reg.pushManager.getSubscription())
          .then((sub) => {
            if (!gone) setOn(!!sub)
          })
          .catch(() => {})
      })
    return () => {
      gone = true
    }
  }, [supported])

  const toggle = async (v: boolean) => {
    setBusy(true)
    try {
      if (!v) {
        await disablePush()
        setOn(false)
        toast('Notifications off')
      } else {
        await enablePush()
        setOn(true)
        toast('Notifications on')
      }
    } catch (e) {
      toast(errorInfo(e).message || 'Could not change notification settings')
    }
    setBusy(false)
  }
  const test = async () => {
    try {
      await sendTestPush()
      toast('Test sent! Should pop up any second')
    } catch (e) {
      toast(errorInfo(e).message || 'Test failed')
    }
  }

  if (!supported)
    return (
      <Section title="Notifications">
        <Row icon="bellSlash" iconTint="var(--grey)" title="Not supported in this browser." />
      </Section>
    )

  return (
    <>
      <Section
        title="Notifications"
        footer={
          on && S.reminder?.on
            ? "Only sent on days you have a routine planned and haven't logged a workout yet." +
              (S.reminder?.tz ? ' ' + `Timezone: ${S.reminder.tz} (auto-detected, updates if you travel).` : '') +
              nudgeNote(S)
            : null
        }
      >
        <Row
          icon="bell"
          iconTint="var(--red)"
          title="Push notifications"
          subtitle="Rest-timer alerts, even if RepLedger is closed."
        >
          <Switch checked={on} disabled={busy} onChange={toggle} />
        </Row>
        {on && (
          <Row icon="calendar" iconTint="var(--orange)" title="Workout day reminder">
            <Switch
              checked={!!S.reminder?.on}
              onChange={() =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), on: !s.reminder?.on, tz: localTZ() }
                })
              }
            />
          </Row>
        )}
        {on && S.reminder?.on && (
          <Row icon="clock" iconTint="var(--purple)" title="Reminder time">
            <input
              type="time"
              className="timef"
              value={S.reminder?.time || DEF.reminder.time}
              onChange={(e) =>
                update((s) => {
                  s.reminder = { ...(s.reminder || DEF.reminder), time: e.target.value, tz: localTZ() }
                })
              }
            />
          </Row>
        )}
        {on && S.reminder?.on && (
          <NudgeRows
            S={S}
            setReminder={(patch) =>
              update((s) => {
                s.reminder = { ...(s.reminder || DEF.reminder), ...patch, tz: localTZ() }
              })
            }
          />
        )}
        {on && <CheckinReminderRow />}
        {on && <WrappedNotifyRow S={S} update={update} />}
      </Section>
      {on && (
        <div style={{ marginTop: -12, marginBottom: 22 }}>
          <Button size="sm" icon="bell" onClick={test}>
            Send test notification
          </Button>
        </div>
      )}
    </>
  )
}
