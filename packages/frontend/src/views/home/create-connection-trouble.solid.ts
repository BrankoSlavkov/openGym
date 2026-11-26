// The dot on Home's gear (Settings → Show connection status), in Solid (migration-plan.md, C1): the
// banner switched off and the sync stuck. The Solid side of use-connection.ts useConnectionTrouble, the
// same reading: connectionView's tone, shown once a pending change has waited PENDING_GRACE_MS, and
// only for someone with a server to sync with (signed in, a guest, or a session the server ended).
import { createEffect, createMemo, createSignal, onCleanup, type Accessor } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { DEMO } from '../../lib/demo.ts'
import { connectionView, showsConnection, PENDING_GRACE_MS } from '../../components/connection-core.ts'

const isOnline = () => typeof navigator === 'undefined' || navigator.onLine !== false

export function createConnectionTrouble(): Accessor<boolean> {
  const on = useStore.select((s) => showsConnection(s.S))
  const user = useStore.select((s) => !!s.user)
  const sync = useStore.select((s) => s.sync)
  const guest = useStore.select((s) => s.isGuest())
  const status = createMemo(() => sync()?.status)
  const [online, setOnline] = createSignal(isOnline())
  const [waited, setWaited] = createSignal(false)
  const onNet = () => setOnline(isOnline())
  window.addEventListener('online', onNet)
  window.addEventListener('offline', onNet)
  onCleanup(() => {
    window.removeEventListener('online', onNet)
    window.removeEventListener('offline', onNet)
  })
  // A pending change is only worth a word once it has waited a while (SyncBanner's grace).
  createEffect(status, (st) => {
    setWaited(false)
    if (st !== 'pending') return
    const tm = setTimeout(() => setWaited(true), PENDING_GRACE_MS)
    return () => clearTimeout(tm)
  })
  return createMemo(() => {
    if (on()) return false
    const view = connectionView(sync(), { online: online() })
    const st = status()
    const show = !DEMO && !!view?.banner && (user() || guest() || st === 'auth') && (st !== 'pending' || waited())
    return show && (view?.tone === 'off' || view?.tone === 'bad' || view?.tone === 'wait')
  })
}
