// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
import { useEffect, useState } from 'react'
import { useNavigate } from '../router/hooks.tsx'
import { useStore } from '../store/useStore.ts'
import { DEMO } from '../lib/demo.ts'
import { tokensOn, getCalendar } from '../lib/api-tokens.ts'
import { calendarSheet } from '../components/CalendarFeed.tsx'
import { Section, Row } from '../components/ui.tsx'

/* Settings → Connections (fork): what your own server hands out to other programs. The calendar
   feed (a private ICS address of your plan), the API tokens for AI assistants over MCP, planners
   and scripts, and where the MCP server is explained. Nothing here brings data in: the fork logs
   everything by hand. Shown signed in only, since every row needs your server. */

const MCP_DOCS = 'https://github.com/DuarteSantos8/openGym/blob/main/mcp/README.md'

export default function ConnectionsPage() {
  const nav = useNavigate()
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const tokens = tokensOn(config, user, DEMO)
  // The calendar feed's state, asked once per visit where the server has tokens.
  const [calendar, setCalendarState] = useState(null)
  useEffect(() => {
    if (tokens)
      getCalendar()
        .then(setCalendarState)
        .catch(() => {})
  }, [tokens])
  return (
    <>
      {tokens && (
        <Section footer="Your planned sessions in Apple, Google or Outlook calendar, from a private address.">
          <Row
            icon="calendar"
            iconTint="var(--red)"
            title="Calendar feed"
            value={calendar?.on ? 'On' : 'Off'}
            accessory="chevron"
            onClick={() => calendarSheet(setCalendarState)}
          />
        </Section>
      )}
      <Section footer="For AI assistants over MCP, planners and scripts. Each sees only what you tick.">
        {tokens && (
          <Row
            icon="key"
            iconTint="var(--purple)"
            title="API tokens"
            accessory="chevron"
            onClick={() => nav('/settings/api-tokens')}
          />
        )}
        <Row
          icon="plug"
          iconTint="var(--purple)"
          title="MCP server"
          subtitle="Let Claude Desktop, Cursor and friends read your training log."
          accessory="chevron"
          onClick={() => (tokens ? nav('/settings/api-tokens') : window.open(MCP_DOCS, '_blank', 'noopener'))}
        />
      </Section>
    </>
  )
}
