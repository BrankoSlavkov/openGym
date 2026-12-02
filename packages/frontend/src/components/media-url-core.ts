import { mediaStore } from '../lib/media-store.ts'
import { fetchToStore, mayFetch } from '../lib/media-sync.ts'

/** One stored file as the state describes it: a MediaRef or its poster. */
export interface MediaFile {
  hash?: unknown
  mime?: unknown
  size?: unknown
}
/** Where a stored file stands (useMediaUrl). */
type MediaUrlStatus = 'ready' | 'loading' | 'idle' | 'missing' | 'offline' | 'none'
export interface MediaUrlState {
  url: string | null
  status: MediaUrlStatus
}
const errorCode = (e: unknown): unknown => (e != null && typeof e === 'object' && 'code' in e ? e.code : undefined)

export function requestMediaUrl(
  hash: string,
  file: MediaFile | null | undefined,
  canFetch: boolean,
  auto: boolean,
  asked: number,
  setState: (state: MediaUrlState | ((prev: MediaUrlState) => MediaUrlState)) => void,
) {
  let alive = true
  let held = false
  const show = (url: string) => {
    if (!alive) {
      mediaStore.release(hash)
      return
    }
    held = true
    setState({ url, status: 'ready' })
  }
  void (async () => {
    const here = await mediaStore.url(hash).catch(() => null)
    if (here) return show(here)
    if (!alive) return
    if (!canFetch) return setState({ url: null, status: 'missing' })
    if (!auto && !asked) return setState({ url: null, status: 'idle' })
    if (!asked && !mayFetch(hash)) return setState({ url: null, status: 'missing' })
    setState((s) => (s.status === 'loading' ? s : { url: null, status: 'loading' }))
    try {
      await fetchToStore(hash, file ?? undefined, { force: asked > 0 })
    } catch (e) {
      if (alive) setState({ url: null, status: errorCode(e) === 'offline' ? 'offline' : 'missing' })
      return
    }
    const got = await mediaStore.url(hash).catch(() => null)
    if (got) show(got)
    else if (alive) setState({ url: null, status: 'missing' })
  })()
  return () => {
    alive = false
    if (held) mediaStore.release(hash)
  }
}

export const mediaHash = (file: MediaFile | null | undefined) => (typeof file?.hash === 'string' ? file.hash : null)

/** A pending file can arrive through prefetch, another card, or after a reconnect. */
export function subscribeMediaArrival(bump: () => void) {
  const off = mediaStore.subscribe(bump)
  globalThis.addEventListener?.('online', bump)
  return () => {
    off()
    globalThis.removeEventListener?.('online', bump)
  }
}
