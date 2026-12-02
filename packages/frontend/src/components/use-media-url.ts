import { useEffect, useState } from 'react'
import { useStore } from '../store/useStore.ts'
import {
  requestMediaUrl,
  subscribeMediaArrival,
  mediaHash,
  type MediaFile,
  type MediaUrlState,
} from './media-url-core.ts'

/**
 * A URL for one stored file ({ hash, mime, size } — a MediaRef or its poster), from the local
 * store, fetching it there first when it is missing and `auto` allows. { url, status, load }:
 * status 'ready' | 'loading' | 'idle' (not here, waiting for a tap) | 'missing' (nobody has it
 * for this device) | 'offline' | 'none' (no file given). load() fetches now, past the backoff —
 * a tap on a tile that failed.
 */
/** What useMediaUrl hands back. */
interface MediaUrl extends MediaUrlState {
  load: () => void
}

export function useMediaUrl(file: MediaFile | null | undefined, { auto = true }: { auto?: boolean } = {}): MediaUrl {
  const hash = mediaHash(file)
  const canFetch = useStore((s) => !!(s.user && s.config?.media))
  const [state, setState] = useState<MediaUrlState>({ url: null, status: hash ? 'loading' : 'none' })
  const [asked, setAsked] = useState(0)
  const [rev, setRev] = useState(0)
  const ready = state.status === 'ready'
  // A file that arrives some other way (the plan's prefetch, another card, the editor) shows up
  // without a tap; and one that failed for lack of a network is tried again when it returns.
  useEffect(() => {
    if (!hash || ready) return
    const bump = () => setRev((v) => v + 1)
    return subscribeMediaArrival(bump)
  }, [hash, ready])
  useEffect(() => {
    if (!hash) {
      setState({ url: null, status: 'none' })
      return
    }
    return requestMediaUrl(hash, file, canFetch, auto, asked, setState)
    // `file` is described by its hash; the rest of it cannot change without the hash changing.
  }, [hash, auto, asked, canFetch, rev])
  return { ...state, load: () => setAsked((n) => n + 1) }
}
