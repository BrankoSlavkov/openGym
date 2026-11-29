// Settings → API tokens (docs/API_TOKENS.md): the profile's side of /api/tokens through the React
// Query client, for the React callers (the calendar feed sheet). The pure helpers are in
// api-tokens-core.ts (migration-plan.md, C5). Solid code reads and
// writes through src/data/ (connections.solid.ts).
import { queryClient } from './query-client.ts'
import {
  getTokensListQueryOptions,
  getTokensListQueryKey,
  tokensCreate,
  tokensRevoke,
  getCalendarGetQueryOptions,
  getCalendarGetQueryKey,
  calendarSet,
  calendarRevoke,
} from '../generated/api.ts'
import type { TokensCreateBody, CalendarSetBody } from '../generated/models/index.ts'

export { webcalUrl } from './api-tokens-core.ts'

export const listTokens = () => queryClient.fetchQuery(getTokensListQueryOptions())
export const createToken = async ({ name, scopes, days }: TokensCreateBody) => {
  const result = await tokensCreate({ name, scopes, days })
  await queryClient.invalidateQueries({ queryKey: getTokensListQueryKey() })
  return result
}
export const revokeToken = async (id?: string) => {
  const result = await tokensRevoke(id ? { id } : {})
  await queryClient.invalidateQueries({ queryKey: getTokensListQueryKey() })
  return result
}

// The calendar feed (api/calendar-feed.ts): a private ICS address of the plan, made of a token of
// its own kind. Settings → Connections → Calendar feed.
export const getCalendar = () => queryClient.fetchQuery(getCalendarGetQueryOptions())
export const setCalendar = async ({ done, renew = false }: CalendarSetBody) => {
  const result = await calendarSet({ done: !!done, ...(renew ? { renew: true } : {}) })
  await queryClient.invalidateQueries({ queryKey: getCalendarGetQueryKey() })
  return result
}
export const stopCalendar = async () => {
  const result = await calendarRevoke()
  await queryClient.invalidateQueries({ queryKey: getCalendarGetQueryKey() })
  return result
}
