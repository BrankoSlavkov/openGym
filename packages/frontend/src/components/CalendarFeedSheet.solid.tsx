/** @jsxImportSource @solidjs/web */
/* Settings → Connections → Calendar feed (v1.4.5), in Solid (migration-plan.md, D4; was CalendarFeed.tsx):
   your planned sessions, and if you like your finished workouts, as a private address Apple Calendar,
   Google Calendar or Outlook subscribe to. The server makes and keeps the address (api/calendar-feed.ts);
   this sheet turns it on, copies it, changes what it shows, makes a new one, or turns it off. Reads and
   writes go through src/data/ (connections.solid.ts). */
import { createSignal, Match, onCleanup, Show, Switch as Case } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { getCalendar, setCalendar, stopCalendar } from '../data/connections.solid.ts'
import { readFresh } from '../data/session.solid.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { Button, Row, Section, Switch } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import CalendarFeedOn from './CalendarFeedOn.solid.tsx'
import type { CalendarFeed } from '../generated/models/index.ts'

const CALENDAR_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/CALENDAR.md'
const toast = (m: string) => useUI.getState().toast(m)
type FeedChange = (feed: CalendarFeed) => void

function CalendarSheet(props: { close: () => void; onChange?: FeedChange }) {
  const [feed, setFeed] = createSignal<CalendarFeed | null>(null)
  const [done, setDone] = createSignal(false)
  const [busy, setBusy] = createSignal(false)
  const [err, setErr] = createSignal(false)
  let gone = false
  onCleanup(() => (gone = true))
  readFresh(getCalendar)
    .then((f) => {
      if (gone) return
      setFeed(f || { on: false })
      setDone(!!f?.done)
    })
    .catch(() => {
      if (!gone) setErr(true)
    })
  const apply = async (fn: () => Promise<CalendarFeed>, msg?: string) => {
    setBusy(true)
    try {
      const f = await fn()
      if (gone) return
      setFeed(f)
      setDone(!!f?.done)
      props.onChange?.(f)
      if (msg) toast(msg)
    } catch {
      toast('Something went wrong')
    } finally {
      if (!gone) setBusy(false)
    }
  }
  const doneRow = () => (
    <Section footer="A tick on every day you trained, with how many sets. Only you see it, the same as the plan.">
      <Row icon="checkCircle" iconTint="var(--green)" title="Show finished workouts too">
        <Switch
          aria-label="Show finished workouts too"
          checked={done()}
          disabled={busy()}
          onChange={(v) => {
            setDone(v)
            if (feed()?.on) void apply(() => setCalendar({ done: v }))
          }}
        />
      </Row>
    </Section>
  )
  return (
    <>
      <div class="intg-head">
        <h3 class="intg-h">
          <Icon name="calendar" />
          <span>Calendar feed</span>
        </h3>
        <Show when={feed()?.on}>
          <span class="intg-pill connected">Connected</span>
        </Show>
      </div>
      <Case>
        <Match when={err()}>
          <p class="intg-lead">Could not reach your server</p>
          <Button variant="plain" onClick={() => props.close()}>
            Done
          </Button>
        </Match>
        <Match when={!feed()}>
          <p class="intg-lead">Loading…</p>
        </Match>
        <Match when={!feed()?.on}>
          <p class="intg-lead">
            Your planned sessions in Apple Calendar, Google Calendar or Outlook, kept up to date. A private link only
            your calendar knows.
          </p>
          {doneRow()}
          <Button variant="primary" disabled={busy()} onClick={() => void apply(() => setCalendar({ done: done() }))}>
            Make my calendar link
          </Button>
          <div style={{ height: '8px' }} />
          <Button variant="tinted" onClick={() => window.open(CALENDAR_DOCS, '_blank', 'noopener')}>
            How to set it up
          </Button>
          <div style={{ height: '8px' }} />
          <Button variant="ghost" class="dim" onClick={() => props.close()}>
            Done
          </Button>
        </Match>
        <Match when={feed()}>
          {(f) => (
            <CalendarFeedOn
              feed={f()}
              busy={busy()}
              doneRow={doneRow()}
              renew={() =>
                apply(() => setCalendar({ done: done(), renew: true }), 'New link made. The old one is gone.')
              }
              stop={() => apply(() => stopCalendar(), 'Calendar feed off')}
              close={() => props.close()}
            />
          )}
        </Match>
      </Case>
    </>
  )
}

export const calendarFeedSheet = (onChange?: FeedChange) =>
  openSolidSheet((close) => <CalendarSheet close={close} onChange={onChange} />)
