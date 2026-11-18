// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// The one December notification on the phones (Your year in openGym, lib/wrapped.js): a local
// notification the app plans for itself, Dec 1 at 18:00 on the phone's clock, the next time it is
// opened before then. No server is involved, so it works the same with or without one. The app
// never asks for permission for it: with notifications off there is the Home card and nothing else.
// A planned one is remembered in the profile (S.wrapped.phone = the year), which also tells a
// server not to send its web push on top (api/wrapped.js), and taken back when the switch in
// Settings → Notifications goes off.

import { wrappedNow } from './wrapped.ts'

/** The notification itself, for `year`, at `at`. */

/**
 * Plans, re-plans or takes back the notification, as notificationPlan says. `update` is the
 * store's, to remember the year; returns what was done ('schedule' | 'cancel' | 'none').
 */
export async function syncWrappedNotification(_S, _update, _now = wrappedNow()) {
  return 'none'
}

/** Calls cb(year) when the December notification is tapped. Returns a function that stops listening. */
export function onWrappedNotificationOpen(_cb) {
  return () => {}
}
