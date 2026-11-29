/** @jsxImportSource @solidjs/web */
/* Settings → Connections (fork), in Solid (migration-plan.md, C5; was Connections.tsx): what your own
   server hands out to other programs. The calendar feed (a private ICS address of your plan), the API
   tokens for AI assistants over MCP, planners and scripts, and where the MCP server is explained.
   Nothing here brings data in: the fork logs everything by hand. Shown signed in only, since every
   row needs your server. The React Settings draws it through a SolidIsland until Settings is Solid (D). */
import { createEffect, createSignal, onCleanup, runWithOwner, Show } from 'solid-js'
import { revalidate } from '@solidjs/router'
import type { CalendarFeed } from '../generated/models/index.ts'
import { useStore } from '../store/useStore.ts'
import { DEMO } from '../lib/demo.ts'
import { nav } from '../lib/nav.ts'
import { tokensOn } from '../lib/api-tokens-core.ts'
import { getCalendar } from '../data/index.solid.ts'
import { Section, Row } from '../components/ui.solid.ts'
import { calendarFeedSheet } from './connections/react-connections-parts.ts'

const MCP_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/mcp/README.md'

// A fresh copy of the feed's state, read outside any owner (the query neither tracks nor needs the router).
const freshCalendar = () =>
  runWithOwner(null, () => {
    revalidate(getCalendar.key)
    return getCalendar()
  })

export default function ConnectionsPage() {
  const tokens = useStore.select((s) => tokensOn(s.config, s.user, DEMO))
  // The calendar feed's state, asked once per visit where the server has tokens.
  const [calendar, setCalendar] = createSignal<CalendarFeed | null>(null)
  let gone = false
  onCleanup(() => (gone = true))
  createEffect(tokens, (on) => {
    if (on)
      freshCalendar()
        .then((c) => {
          if (!gone) setCalendar(c)
        })
        .catch(() => {})
  })
  return (
    <>
      <Show when={tokens()}>
        <Section footer="Your planned sessions in Apple, Google or Outlook calendar, from a private address.">
          <Row
            icon="calendar"
            iconTint="var(--red)"
            title="Calendar feed"
            value={calendar()?.on ? 'On' : 'Off'}
            accessory="chevron"
            onClick={() => calendarFeedSheet((feed) => setCalendar(feed))}
          />
        </Section>
      </Show>
      <Section footer="For AI assistants over MCP, planners and scripts. Each sees only what you tick.">
        <Show when={tokens()}>
          <Row
            icon="key"
            iconTint="var(--purple)"
            title="API tokens"
            accessory="chevron"
            onClick={() => nav('/settings/api-tokens')}
          />
        </Show>
        <Row
          icon="plug"
          iconTint="var(--purple)"
          title="MCP server"
          subtitle="Let Claude Desktop, Cursor and friends read your training log."
          accessory="chevron"
          onClick={() => (tokens() ? nav('/settings/api-tokens') : window.open(MCP_DOCS, '_blank', 'noopener'))}
        />
      </Section>
    </>
  )
}
