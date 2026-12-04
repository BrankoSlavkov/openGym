/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal } from 'solid-js'
import { useStore } from '../store/useStore.ts'
import { mediaStore } from '../lib/media-store.ts'
import { requestMediaUrl, type MediaFile, type MediaUrlState } from './media-url-core.ts'

/** Load and hold a full-size progress photo for the lifetime of its comparison cell or overlay. */
export function createProgressMediaUrl(file: () => MediaFile) {
  const canFetch = useStore.select((s) => !!(s.user && s.config?.media))
  const [state, setState] = createSignal<MediaUrlState>({ url: null, status: 'loading' })
  const [revision, setRevision] = createSignal(0)
  const pending = createMemo(() => state().status !== 'ready')
  createEffect(pending, (waiting) => {
    if (!waiting) return
    const bump = () => setRevision((v) => v + 1)
    const off = mediaStore.subscribe(bump)
    globalThis.addEventListener?.('online', bump)
    return () => {
      off()
      globalThis.removeEventListener?.('online', bump)
    }
  })
  const hash = createMemo(() => {
    const { hash } = file()
    return typeof hash === 'string' ? hash : null
  })
  const request = createMemo(() => ({ hash: hash(), canFetch: canFetch(), revision: revision() }))
  createEffect(request, ({ hash, canFetch }) => {
    setState({ url: null, status: hash ? 'loading' : 'none' })
    if (hash) return requestMediaUrl(hash, file(), canFetch, true, 0, setState)
  })
  return createMemo(() => state().url)
}
