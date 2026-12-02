/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import {
  mediaHash,
  requestMediaUrl,
  subscribeMediaArrival,
  type MediaFile,
  type MediaUrlState,
} from './media-url-core.ts'

/** Hold an object URL while its view is mounted. A tap can retry past the fetch backoff. */
export function createMediaUrl(file: () => MediaFile | null | undefined, auto = () => true) {
  const hash = createMemo(() => mediaHash(file()))
  const canFetch = useStore.select((s) => !!(s.user && s.config?.media))
  let lastHash = untrack(hash)
  const [state, setState] = createSignal<MediaUrlState>({
    url: null,
    status: lastHash ? 'loading' : 'none',
  })
  const [asked, setAsked] = createSignal(0)
  const [revision, setRevision] = createSignal(0)
  const pending = createMemo(() => !!hash() && state().status !== 'ready')
  createEffect(pending, (waiting) => {
    if (waiting) return subscribeMediaArrival(() => setRevision((n) => n + 1))
  })
  createEffect(
    () => JSON.stringify([hash(), canFetch(), auto(), asked(), revision()]),
    () =>
      untrack(() => {
        const current = hash()
        // A retry can reuse the held URL. A different file must start with its own loading state.
        if (current !== lastHash) {
          lastHash = current
          setState({ url: null, status: current ? 'loading' : 'none' })
        }
        if (current) return requestMediaUrl(current, file(), canFetch(), auto(), asked(), setState)
      }),
  )
  return {
    url: createMemo(() => state().url),
    status: createMemo(() => state().status),
    load: () => setAsked((n) => n + 1),
  }
}
