// The connection indicator's state in Solid (migration-plan.md, A3): shared by the banner
// (SyncBanner.solid.tsx) and the dot that stands in for it on the Home tab when the banner is
// switched off (TabBar.solid.tsx). The words are connection-core.ts (the React side,
// use-connection.ts, went with its last caller in D1).
import { createEffect, createMemo, createSignal, onCleanup, type Accessor } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import {
  connectionShows,
  connectionView,
  isOnline,
  isTroubleTone,
  PENDING_GRACE_MS,
  showsConnection,
  type ConnectionView,
} from './connection-core.ts'

/** Whether the device has a network, following the browser's online and offline events. */
export function createOnline(): Accessor<boolean> {
  const [online, setOnline] = createSignal(isOnline(), { ownedWrite: true })
  const on = () => setOnline(isOnline())
  window.addEventListener('online', on)
  window.addEventListener('offline', on)
  onCleanup(() => {
    window.removeEventListener('online', on)
    window.removeEventListener('offline', on)
  })
  return online
}

export interface Connection {
  view: Accessor<ConnectionView | null>
  /** Whether the indicator would say its line right now. */
  show: Accessor<boolean>
  user: Accessor<boolean>
  status: Accessor<string | undefined>
}

/** What the indicator would say right now, and whether it would say it. */
export function createConnection(): Connection {
  const user = useStore.select((s) => !!s.user)
  const sync = useStore.select((s) => s.sync)
  const guest = useStore.select((s) => s.isGuest())
  const online = createOnline()
  const status = createMemo(() => sync()?.status)
  // A change waiting is said only once it has waited past the grace period.
  const [waited, setWaited] = createSignal(false, { ownedWrite: true })
  createEffect(status, (st) => {
    setWaited(false)
    if (st !== 'pending') return
    const tm = setTimeout(() => setWaited(true), PENDING_GRACE_MS)
    return () => clearTimeout(tm)
  })
  const view = createMemo(() => connectionView(sync(), { online: online() }))
  const show = createMemo(() =>
    connectionShows(view(), { user: user(), guest: guest(), status: status(), waited: waited() }),
  )
  return { view, show, user, status }
}

/* True while the banner is switched off and the connection has a problem worth seeing (#369,
   #330): offline, the server unreachable or answering with an error, refusing this device, a
   sign-in question still open, or changes waiting past the grace period. */
export function createConnectionTrouble(): Accessor<boolean> {
  const on = useStore.select((s) => showsConnection(s.S))
  const conn = createConnection()
  return createMemo(() => !on() && conn.show() && isTroubleTone(conn.view()))
}
