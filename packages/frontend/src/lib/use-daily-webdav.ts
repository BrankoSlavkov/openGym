// The daily WebDAV backup (#582), started by the app shell (App.tsx): a little after start, when
// the app comes back to the screen, and every hour while it stays open (lib/daily-webdav.ts).
// lib/webdav-run.js runBackup does nothing unless this device set a folder up and the last good
// backup is old enough.
import { useEffect } from 'react'
import { startDailyWebdav } from './daily-webdav.ts'

export function useDailyWebdav(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return
    return startDailyWebdav()
  }, [enabled])
}
