import type { MediaRef } from '../lib/domain-types.ts'
import type { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { mediaStore } from '../lib/media-store.ts'
import { limitsFrom, fmtMB } from '../lib/media-limits.ts'

type StoreState = ReturnType<typeof useStore.getState>

interface PickerUpdates {
  setBusy: (busy: boolean) => void
  setWarning: (warning: string | null) => void
  setShrinking: (progress: number | null) => void
}

const toast = (m: string) => useUI.getState().toast(m)

// A write the local store refused for room — IndexedDB's quota (Firefox names it its own way), or
// a full phone under the file store. The file itself was fine; saying the browser cannot read it
// would send someone looking for a different file.
// What a caught error may carry: a DOMException's name, an Error's message, a MediaError's code
// and numbers, and `shrunk` (set below when the clip was squeezed first).
interface ErrorFields {
  name?: unknown
  message?: unknown
  code?: unknown
  shrunk?: unknown
  mb?: unknown
  sec?: unknown
}
const fieldsOf = (e: unknown): ErrorFields => (e != null && typeof e === 'object' ? e : {})

const noRoom = (e: unknown) => {
  const f = fieldsOf(e)
  return (
    f.name === 'QuotaExceededError' ||
    f.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    /ENOSPC|no space left/i.test(typeof f.message === 'string' ? f.message : '')
  )
}

/** The sentence for a refused file (MediaError codes from lib/media-ingest.js), or for a device
 *  that had no room to keep it. */
export function mediaErrorText(e: unknown) {
  if (noRoom(e)) return 'There is no room left on this device for that file.'
  const f = fieldsOf(e)
  switch (f.code) {
    case 'type':
      return 'That file type isn’t supported. Use a photo, a GIF, or an MP4, MOV or WebM video.'
    case 'too-large':
      return f.shrunk
        ? `That video is still too big after squeezing it. Max ${fmtMB(Number(f.mb))} MB, so a shorter clip will fit.`
        : `That file is too big. Max ${fmtMB(Number(f.mb))} MB.`
    case 'too-long':
      return `That video is too long. Max ${String(f.sec)} seconds.`
    case 'photo-too-big':
      return 'That photo is too large to process on this device.'
    case 'offline':
      return 'You’re offline. Try again once you’re back online.'
    default:
      return 'This browser cannot read that file.'
  }
}

// The ingest is split off and loaded on first use. A failed load is not remembered here, so the
// next pick (back online) tries again.
const loadIngest = () =>
  import('../lib/media-ingest.ts').catch(() => {
    throw Object.assign(new Error('media ingest did not load'), { code: 'offline' })
  })
/** A busy picker's button: how far a video's shrinking is (0 to 1), or that a file is being read. */
export const busyText = (shrinking: number | null) =>
  shrinking != null ? `Shrinking the video… ${Math.round(shrinking * 100)}%` : 'Loading…'

// The video shrinker too (lib/video-shrink.js), only for a video worth shrinking.
const loadShrink = () => import('../lib/video-shrink.ts').catch(() => null)

export async function pickMedia(
  picked: Blob | null | undefined,
  user: StoreState['user'],
  config: StoreState['config'],
  { setBusy, setWarning, setShrinking }: PickerUpdates,
): Promise<MediaRef | null> {
  let file = picked
  if (!file) return null
  setBusy(true)
  setWarning(null)
  try {
    // The ingest (decoders, canvas, the MP4 walk) only loads when someone picks a file.
    // Offline before that code was ever cached, the load fails: that is no fault of the file.
    const { ingestMediaFile } = await loadIngest()
    const limits = limitsFrom(config)
    // A big video is made smaller here first, with its progress on the button. Whatever goes
    // wrong there, the clip as it was is what the ingest gets.
    let shrunk = false
    const vs = await loadShrink()
    if (vs && vs.shouldShrink(file, limits)) {
      setShrinking(0)
      let last = 0
      const small = await vs
        .shrinkVideo(file, {
          limits,
          onProgress: (p) => {
            const r = Math.floor(p * 100)
            if (r !== last) {
              last = r
              setShrinking(p)
            }
          },
        })
        .catch(() => null)
      setShrinking(null)
      if (small) {
        file = small
        shrunk = true
      }
    }
    let out
    try {
      out = await ingestMediaFile(file, limits)
    } catch (e) {
      if (shrunk && e != null && typeof e === 'object') Object.assign(e, { shrunk: true })
      throw e
    }
    for (const b of out.blobs) await mediaStore.put(b.hash, b.blob, { mime: b.mime, pending: true })
    // A guest's or a local phone's copy is the only one: ask the browser not to evict it under
    // storage pressure. Best effort, and absent on plain http.
    if (!user) {
      try {
        globalThis.navigator?.storage?.persist?.()?.catch?.(() => {})
      } catch {
        /* not offered */
      }
    }
    if (out.warnings.includes('codec'))
      setWarning('This video may not play on every device. MP4 (H.264) plays everywhere.')
    return out.media
  } catch (e) {
    toast(mediaErrorText(e))
    return null
  } finally {
    setBusy(false)
    setShrinking(null)
  }
}

/** What the field changes: the media, or the link, one at a time. */
export type CustomMediaChange = { media: MediaRef | null } | { url: string }

export interface CustomMediaFieldProps {
  media: MediaRef | null | undefined
  url: string | null | undefined
  onChange: (change: CustomMediaChange) => void
}

export function watchMediaStorage(setStorable: (value: boolean) => void) {
  let alive = true
  mediaStore.ready().then(
    () => {
      if (alive) setStorable(mediaStore.persistent)
    },
    () => {
      if (alive) setStorable(false)
    },
  )
  return () => {
    alive = false
  }
}

export function mediaPickerAvailability(
  user: StoreState['user'],
  config: StoreState['config'],
  storable: boolean,
  busy: boolean,
) {
  // A known server without a media block cannot keep an upload. Unknown config (e.g. at offline
  // startup) still allows saving locally until sync can reach the server.
  const serverLacks = !!config && !config.media
  const note = !storable
    ? 'This browser cannot store photos or videos here.'
    : serverLacks
      ? 'Your server does not store photos and videos yet.'
      : !user
        ? 'Kept on this device only. Export with photos & videos keeps a copy.'
        : null
  return { note, showAdd: !serverLacks, canAdd: !busy && storable && !serverLacks }
}

export function takeMediaFile(input: HTMLInputElement) {
  const file = input.files?.[0]
  input.value = '' // picking the same file again still fires onChange
  return file
}
