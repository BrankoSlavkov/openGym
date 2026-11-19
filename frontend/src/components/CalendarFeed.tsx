import * as stylex from '@stylexjs/stylex'
import { styles } from './CalendarFeed.styles.ts'
import { useEffect, useState } from 'react'
import { useUI } from '../store/useUI.ts'
import { fmtAgo } from '../lib/format.ts'
import { copyText } from '../lib/clipboard.ts'
import { getCalendar, setCalendar, stopCalendar, webcalUrl } from '../lib/api-tokens.ts'
import { confirmSheet } from '../sheets.tsx'
import { Section, Row, Switch, Button } from './ui.tsx'
import Icon from './Icon.tsx'
import type { CalendarFeed } from '../generated/models/index.ts'

/* Settings → Connections → Calendar feed (v1.4.5): your planned sessions, and if you like your
   finished workouts, as a private address Apple Calendar, Google Calendar or Outlook subscribe
   to. The server makes and keeps the address (api/calendar-feed.ts); this sheet turns it
   on, copies it, changes what it shows, makes a new one, or turns it off. */

const CALENDAR_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/docs/CALENDAR.md'
const toast = (m: string) => useUI.getState().toast(m)
type FeedChange = (feed: CalendarFeed) => void

export const calendarSheet = (onChange?: FeedChange) =>
  useUI.getState().openSheet((close) => <CalendarSheet close={close} onChange={onChange} />)

export function CalendarSheet({ close, onChange }: { close: () => void; onChange?: FeedChange }) {
  const [feed, setFeed] = useState<CalendarFeed | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState(false)
  useEffect(() => {
    let gone = false
    getCalendar()
      .then((f) => {
        if (!gone) {
          setFeed(f || { on: false })
          setDone(!!f?.done)
        }
      })
      .catch(() => {
        if (!gone) setErr(true)
      })
    return () => {
      gone = true
    }
  }, [])
  const apply = async (fn: () => Promise<CalendarFeed>, msg?: string) => {
    setBusy(true)
    try {
      const f = await fn()
      setFeed(f)
      setDone(!!f?.done)
      onChange?.(f)
      if (msg) toast(msg)
    } catch {
      toast('Something went wrong')
    } finally {
      setBusy(false)
    }
  }
  const copy = async () => {
    if (feed?.url && await copyText(feed.url)) toast('Link copied. Paste it into your calendar app.')
    else toast('Something went wrong')
  }
  const head = (
    <div className="intg-head">
      <h3 className="intg-h">
        <Icon name="calendar" />
        <span>Calendar feed</span>
      </h3>
      {feed?.on && <span className="intg-pill connected">Connected</span>}
    </div>
  )
  if (err)
    return (
      <>
        {head}
        <p className="intg-lead">Could not reach your server</p>
        <Button variant="plain" onClick={close}>
          Done
        </Button>
      </>
    )
  if (!feed)
    return (
      <>
        {head}
        <p className="intg-lead">Loading…</p>
      </>
    )
  const doneRow = (
    <Section footer="A tick on every day you trained, with how many sets. Only you see it, the same as the plan.">
      <Row icon="checkCircle" iconTint="var(--green)" title="Show finished workouts too">
        <Switch
          aria-label="Show finished workouts too"
          checked={done}
          disabled={busy}
          onChange={(v) => {
            setDone(v)
            if (feed.on) void apply(() => setCalendar({ done: v }))
          }}
        />
      </Row>
    </Section>
  )
  if (!feed.on)
    return (
      <>
        {head}
        <p className="intg-lead">
          Your planned sessions in Apple Calendar, Google Calendar or Outlook, kept up to date. A private link only your
          calendar knows.
        </p>
        {doneRow}
        <Button variant="primary" disabled={busy} onClick={() => apply(() => setCalendar({ done }))}>
          Make my calendar link
        </Button>
        <div style={{ height: 8 }} />
        <Button variant="tinted" onClick={() => window.open(CALENDAR_DOCS, '_blank', 'noopener')}>
          How to set it up
        </Button>
        <div style={{ height: 8 }} />
        <Button variant="ghost" className="dim" onClick={close}>
          Done
        </Button>
      </>
    )
  return (
    <>
      {head}
      <p className="intg-lead">
        Subscribe to this link in your calendar app. Anyone with it sees your plan, so keep it to yourself.
      </p>
      {feed.url ? (
        <div className={'cal-url ' + stylex.props(styles.calUrl).className} translate="no">
          <code>{feed.url}</code>
        </div>
      ) : (
        <p className="intg-note warn">The server cannot show this link again. Make a new one.</p>
      )}
      <p className="intg-note">
        {feed.used ? `Last fetched by a calendar ${fmtAgo(feed.used)}` : 'No calendar has fetched it yet.'}
      </p>
      {feed.url && (
        <div className="intg-btns" style={{ marginTop: 12 }}>
          <Button variant="primary" icon="copy" onClick={copy}>
            Copy link
          </Button>
          <Button
            variant="tinted"
            icon="calendar"
            onClick={() => {
              window.location.href = webcalUrl(feed.url)
            }}
          >
            Open in my calendar app
          </Button>
        </div>
      )}
      <div style={{ height: 12 }} />
      {doneRow}
      <div className="sect-b">
        <button
          type="button"
          className="lrow tap"
          disabled={busy}
          onClick={() =>
            confirmSheet({
              title: 'Make a new link?',
              message: 'The old link stops working, and every calendar that uses it needs the new one.',
              confirmText: 'Make a new link',
              onConfirm: () => apply(() => setCalendar({ done, renew: true }), 'New link made. The old one is gone.'),
            })
          }
        >
          <Icon name="reset" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Make a new link</span>
          </span>
        </button>
      </div>
      <div className="sect-b intg-end">
        <button
          type="button"
          className="lrow tap danger"
          disabled={busy}
          onClick={() =>
            confirmSheet({
              title: 'Turn off the calendar feed?',
              message: 'The link stops working at once. What your calendar already shows may stay until it refreshes.',
              confirmText: 'Turn off',
              danger: true,
              onConfirm: () => apply(() => stopCalendar(), 'Calendar feed off'),
            })
          }
        >
          <Icon name="trash" className="intg-act-i" />
          <span className="lrow-m">
            <span className="lrow-t">Turn off</span>
          </span>
        </button>
      </div>
      <div style={{ height: 8 }} />
      <Button variant="plain" onClick={close}>
        Done
      </Button>
    </>
  )
}
