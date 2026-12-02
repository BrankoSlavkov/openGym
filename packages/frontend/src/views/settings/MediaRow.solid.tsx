/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, onSettled } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { syncMedia } from '../../lib/media-sync.ts'
import { getMediaStatus, subscribeMediaStatus, pendingRefCount, localOnlyRefCount } from '../../lib/media-owed.ts'
import { fmtMB, MB } from '../../lib/media-limits.ts'
import { Row } from '../../components/ui.solid.ts'

/* Settings → Data → "Photos & videos": how much of the server's space they take and what is still
   waiting to go up; a tap sends what is waiting now, offers again what the server refused, and
   lets a device that showed a file as missing ask for it again. On a device without a server that
   stores media, it says they are kept here only. */
export function MediaRow() {
  const S = useStore.select((s) => s.S)
  const user = useStore.select((s) => !!s.user)
  const config = useStore.select((s) => s.config)
  const [status, setStatus] = createSignal(getMediaStatus)
  onSettled(() => {
    const dispose = subscribeMediaStatus(() => setStatus(getMediaStatus()))
    setStatus(getMediaStatus())
    return dispose
  })
  // Signed in, the files go to the server unless it has said it stores none. A config not known
  // yet — a start without a network; it is not kept between starts — is not that answer:
  // what is waiting is counted as waiting (and goes up once the server answers), not called
  // local-only as a guest's files are.
  const remote = createMemo(() => user() && (config() == null || !!config()?.media))
  createEffect(remote, (remote) => {
    if (remote) void syncMedia()
  })
  // Set videos kept on this device (lib/set-videos.ts) are pending for good: not waiting, kept.
  const phoneOnly = createMemo(() => (remote() ? localOnlyRefCount(S()) : 0))
  const sub = createMemo(() => {
    if (!remote()) return 'Kept on this device only. Export with photos & videos keeps a copy.'
    const pending = Math.max(0, pendingRefCount(S()) - phoneOnly())
    const u = status().usage
    const usage =
      u?.quotaBytes && u.quotaBytes > 0
        ? `${fmtMB((u.bytes || 0) / MB)} of ${fmtMB(Math.round(u.quotaBytes / MB))} MB used on your server`
        : null
    return (
      [
        usage,
        pending ? `${pending} waiting to upload` : null,
        phoneOnly() ? `Set videos only on this device: ${phoneOnly()}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || undefined
    )
  })
  return (
    <Row
      icon="image"
      iconTint="var(--teal)"
      title={'Photos & videos'}
      subtitle={sub()}
      onClick={remote() ? () => syncMedia({ force: true, retryRejected: true }) : undefined}
    />
  )
}
