/** @jsxImportSource @solidjs/web */
import { action, createOptimistic, isPending } from 'solid-js'
import * as api from '../generated/fetch.ts'
import type { CalendarSetBody } from '../generated/models/index.ts'
import { dataAction, dataQuery } from './session.solid.ts'
import { getSharingExport, getSharingLog } from './sharing.solid.ts'

export const listTokens = dataQuery('/api/tokens', (signal) => api.tokensList({ signal }))
export const getCalendar = dataQuery('/api/calendar', (signal) => api.calendarGet({ signal }))

const tokenKeys = [listTokens.key, getSharingLog.key, getSharingExport.key]
// The calendar appears in the token list, and revoking all tokens also revokes the feed.
const calendarKeys = [getCalendar.key, ...tokenKeys]
export const createToken = dataAction(api.tokensCreate, ...tokenKeys)
export const revokeToken = dataAction((id?: string) => api.tokensRevoke(id ? { id } : {}), ...calendarKeys)
export const setCalendar = dataAction(
  ({ done, renew = false }: CalendarSetBody) => api.calendarSet({ done: !!done, ...(renew ? { renew: true } : {}) }),
  ...calendarKeys,
)
export const stopCalendar = dataAction(api.calendarRevoke, ...calendarKeys)

/** Let the calendar switch reflect a toggle while the server saves it. */
export function createCalendarCompletionPreference() {
  const [done, setDone] = createOptimistic(async () => !!(await getCalendar()).done)
  const [saving, setSaving] = createOptimistic(false)
  const set = action(function* (includeCompleted: boolean) {
    setDone(includeCompleted)
    setSaving(true)
    yield setCalendar({ done: includeCompleted })
  })
  return { done, pending: () => saving() || isPending(done), set }
}
