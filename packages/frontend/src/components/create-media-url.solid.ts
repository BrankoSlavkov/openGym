/** @jsxImportSource @solidjs/web */
// A stored photo's object URL in Solid, the side of CustomMedia.tsx useMediaUrl that loads by itself
// (`auto`): from this device's media store, else fetched from a server that keeps media. A file that
// arrives some other way shows up without a tap, and one that failed for lack of a network is tried
// again when it returns. The URL is released when the file changes or the owner goes.
import { createEffect, createMemo, createSignal } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { mediaStore } from '../lib/media-store.ts'
import { requestMediaUrl, type MediaFile, type MediaUrlState } from './media-url-core.ts'

export function createMediaUrl(file: () => MediaFile | null | undefined) {
  const canFetch = useStore.select((s) => !!(s.user && s.config?.media))
  const hash = createMemo(() => {
    const f = file()
    return f && typeof f.hash === 'string' ? f.hash : null
  })
  const [state, setState] = createSignal<MediaUrlState>({ url: null, status: 'loading' })
  const [rev, setRev] = createSignal(0)
  const waiting = createMemo(() => !!hash() && state().status !== 'ready')
  createEffect(waiting, (yes) => {
    if (!yes) return
    const bump = () => setRev((v) => v + 1)
    const off = mediaStore.subscribe(bump)
    globalThis.addEventListener?.('online', bump)
    return () => {
      off()
      globalThis.removeEventListener?.('online', bump)
    }
  })
  // `file` is described by its hash; the rest of it cannot change without the hash changing.
  createEffect(
    () => `${hash() ?? ''}|${canFetch()}|${rev()}`,
    () => {
      const h = hash()
      if (!h) {
        setState({ url: null, status: 'none' })
        return
      }
      return requestMediaUrl(h, file(), canFetch(), true, 0, setState)
    },
  )
  return state
}
