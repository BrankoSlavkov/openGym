// The daily WebDAV backup (#582), the Solid side of lib/use-daily-webdav.ts, for the app shell: a
// little after start, when the app comes back to the screen, and every hour while it stays open
// (lib/daily-webdav.ts). runBackup does nothing unless this device set a folder up and the last
// good backup is old enough.
import { createEffect } from 'solid-js'
import { startDailyWebdav } from '../lib/daily-webdav.ts'

/** Runs the schedule while `enabled()` holds; it stops when that turns false or the owner goes. */
export function createDailyWebdav(enabled: () => boolean): void {
  createEffect(enabled, (on) => (on ? startDailyWebdav() : undefined))
}
