/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, createSignal, runWithOwner } from 'solid-js'
import { getSharedMedia } from '../../data/community.solid.ts'

export function createSharedFile(
  hash: () => string | null | undefined,
  size: () => number | undefined = () => undefined,
) {
  const [url, setUrl] = createSignal<string>()
  const request = createMemo(() => {
    const id = hash()
    return id ? { id, size: size() } : null
  })
  createEffect(request, (file) => {
    setUrl(undefined)
    if (!file) return
    let live = true
    let objectUrl: string | undefined
    void runWithOwner(null, () => getSharedMedia(file.id, file.size))
      .then((blob) => {
        if (!live) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
      })
      .catch(() => {})
    return () => {
      live = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  })
  return url
}
