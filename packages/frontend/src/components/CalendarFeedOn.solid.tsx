/** @jsxImportSource @solidjs/web */
// The calendar feed sheet while the feed is on (CalendarFeedSheet.solid.tsx; migration-plan.md, D4): the
// address, when a calendar last fetched it, copy and open, what it shows, a new link, turn off.
import { Show, type Element as SolidElement } from 'solid-js'
import { useUI } from '../store/useUI.ts'
import { fmtAgo } from '../lib/format.ts'
import { copyText } from '../lib/clipboard.ts'
import { webcalUrl } from '../lib/api-tokens-core.ts'
import { sx } from '../solid/sx.ts'
import { confirmSheet } from './sheets/ConfirmSheet.solid.tsx'
import { Button } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import { styles } from './CalendarFeed.styles.ts'
import type { CalendarFeed } from '../generated/models/index.ts'

const toast = (m: string) => useUI.getState().toast(m)

export interface CalendarFeedOnProps {
  feed: CalendarFeed
  busy: boolean
  doneRow: SolidElement
  renew: () => Promise<void>
  stop: () => Promise<void>
  close: () => void
}

export default function CalendarFeedOn(props: CalendarFeedOnProps) {
  const copy = async () => {
    const url = props.feed.url
    if (url && (await copyText(url))) toast('Link copied. Paste it into your calendar app.')
    else toast('Something went wrong')
  }
  return (
    <>
      <p class="intg-lead">
        Subscribe to this link in your calendar app. Anyone with it sees your plan, so keep it to yourself.
      </p>
      <Show
        when={props.feed.url}
        fallback={<p class="intg-note warn">The server cannot show this link again. Make a new one.</p>}
      >
        {(url) => (
          <div {...sx('cal-url', styles.calUrl)} translate="no">
            <code>{url()}</code>
          </div>
        )}
      </Show>
      <p class="intg-note">
        {props.feed.used ? `Last fetched by a calendar ${fmtAgo(props.feed.used)}` : 'No calendar has fetched it yet.'}
      </p>
      <Show when={props.feed.url}>
        {(url) => (
          <div class="intg-btns" style={{ 'margin-top': '12px' }}>
            <Button variant="primary" icon="copy" onClick={() => void copy()}>
              Copy link
            </Button>
            <Button
              variant="tinted"
              icon="calendar"
              onClick={() => {
                window.location.href = webcalUrl(url())
              }}
            >
              Open in my calendar app
            </Button>
          </div>
        )}
      </Show>
      <div style={{ height: '12px' }} />
      {props.doneRow}
      <div class="sect-b">
        <button
          type="button"
          class="lrow tap"
          disabled={props.busy}
          onClick={() =>
            confirmSheet({
              title: 'Make a new link?',
              message: 'The old link stops working, and every calendar that uses it needs the new one.',
              confirmText: 'Make a new link',
              onConfirm: () => props.renew(),
            })
          }
        >
          <Icon name="reset" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Make a new link</span>
          </span>
        </button>
      </div>
      <div class="sect-b intg-end">
        <button
          type="button"
          class="lrow tap danger"
          disabled={props.busy}
          onClick={() =>
            confirmSheet({
              title: 'Turn off the calendar feed?',
              message: 'The link stops working at once. What your calendar already shows may stay until it refreshes.',
              confirmText: 'Turn off',
              danger: true,
              onConfirm: () => props.stop(),
            })
          }
        >
          <Icon name="trash" class="intg-act-i" />
          <span class="lrow-m">
            <span class="lrow-t">Turn off</span>
          </span>
        </button>
      </div>
      <div style={{ height: '8px' }} />
      <Button variant="plain" onClick={() => props.close()}>
        Done
      </Button>
    </>
  )
}
