/** @jsxImportSource @solidjs/web */
import { createSignal, createMemo, createEffect } from 'solid-js'
import { loadTrainerPhoto } from '../../data/trainer.solid.ts'
import { apiBlob } from '../../lib/api.ts'
import { mediaStore } from '../../lib/media-store.ts'

export type Photo = { hash: string; d: string }

export type PhotoProps = { p: Photo; memberId: string | null }

// One photo's URL: { url, failed }. Revoked (or released) the moment it leaves the screen.
export function createPhoto(props: PhotoProps) {
  const [st, setSt] = createSignal<{ url: string | null; failed: boolean }>({ url: null, failed: false })
  const hash = createMemo(() => props.p.hash)
  const memberId = createMemo(() => props.memberId)
  const source = createMemo(() => [memberId(), hash()] as const)
  createEffect(source, ([memberId, hash]) => {
    const request = new AbortController()
    setSt({ url: null, failed: false })
    let alive = true,
      held = false
    let own: string | null = null
    const done = (url: string | null) => {
      if (alive) setSt({ url, failed: !url })
    }
    void (async () => {
      if (!memberId) {
        try {
          const u = await mediaStore.url(hash)
          if (u) {
            held = true
            if (!alive) {
              mediaStore.release(hash)
              return
            }
            return done(u)
          }
        } catch {
          /* not on this device */
        }
      }
      if (!alive) return
      try {
        const b = memberId
          ? await loadTrainerPhoto(memberId, hash, request)
          : await apiBlob('/api/media/' + hash, { signal: request.signal })
        if (!alive || request.signal.aborted) return
        own = URL.createObjectURL(b)
        done(own)
      } catch {
        done(null)
      }
    })()
    return () => {
      alive = false
      request.abort()
      if (own) URL.revokeObjectURL(own)
      if (held) mediaStore.release(hash)
    }
  })
  return st
}
