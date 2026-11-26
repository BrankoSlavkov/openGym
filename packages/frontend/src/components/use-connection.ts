// The connection indicator's state for React screens (Home's dot, Settings), while they are React
// (migration-plan.md, A3). The Solid side is create-connection.solid.ts; both word it through
// connection-core.ts. Deleted with the last React caller.
import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import {
  connectionShows,
  connectionView,
  isOnline,
  isTroubleTone,
  PENDING_GRACE_MS,
  showsConnection,
} from './connection-core.ts'

// Whether the device has a network, for a screen that has to change its words when it comes or goes.
export function useOnline() {
  const [online, setOnline] = useState(isOnline)
  useEffect(() => {
    const on = () => setOnline(isOnline())
    window.addEventListener('online', on)
    window.addEventListener('offline', on)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', on)
    }
  }, [])
  return online
}

// What the indicator would say right now, and whether it would say it.
function useConnection() {
  const user = useStore((s) => s.user)
  const sync = useStore((s) => s.sync)
  const guest = useStore((s) => s.isGuest())
  const online = useOnline()
  const [waited, setWaited] = useState(false)
  const status = sync?.status
  useEffect(() => {
    setWaited(false)
    if (status !== 'pending') return
    const tm = setTimeout(() => setWaited(true), PENDING_GRACE_MS)
    return () => clearTimeout(tm)
  }, [status])
  const view = connectionView(sync, { online })
  return { view, show: connectionShows(view, { user: !!user, guest, status, waited }) }
}

/* True while the banner is switched off and the connection has a problem worth seeing (#369,
   #330): the Home tab and Settings carry the dot. */
export function useConnectionTrouble() {
  const on = useStore((s) => showsConnection(s.S))
  const { view, show } = useConnection()
  return !on && show && isTroubleTone(view)
}
