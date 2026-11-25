// The daily WebDAV backup's schedule (#582), without a framework: a little after start, when the
// app comes back to the screen, and every hour while it stays open. Shared by
// lib/use-daily-webdav.ts (React) and primitives/create-daily-webdav.ts (Solid).
// lib/webdav-run.ts runBackup does nothing unless this device set a folder up and the last good
// backup is old enough.
import { runBackup } from './webdav-run.ts'

/** Starts the schedule; returns its stop. */
export function startDailyWebdav() {
  const go = () => {
    if (typeof document === 'undefined' || !document.hidden) runBackup().catch(() => {})
  }
  const first = setTimeout(go, 15000)
  const every = setInterval(go, 3600000)
  const vis = () => {
    if (!document.hidden) go()
  }
  document.addEventListener('visibilitychange', vis)
  return () => {
    clearTimeout(first)
    clearInterval(every)
    document.removeEventListener('visibilitychange', vis)
  }
}
