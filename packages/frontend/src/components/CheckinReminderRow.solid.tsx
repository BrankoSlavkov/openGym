/** @jsxImportSource @solidjs/web */
import { createMemo } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { reminderOf } from '../lib/checkin-reminder.ts'
import { Row } from './ui.solid.ts'
import { checkinReminderSheet } from './sheets/settings-sheets-lazy.ts'

/** The row in Settings → Notifications. */
export function CheckinReminderRow() {
  const reminder = useStore.select((s) => s.S.checkinReminder)
  const r = createMemo(() => reminderOf({ checkinReminder: reminder() }))
  const on = () => r().on && Object.keys(r().items).length > 0
  return (
    <Row
      icon={on() ? 'bell' : 'bellSlash'}
      iconTint="var(--orange)"
      title="Check-in reminders"
      accessory="chevron"
      value={on() ? 'On' : 'Off'}
      onClick={checkinReminderSheet}
    />
  )
}
