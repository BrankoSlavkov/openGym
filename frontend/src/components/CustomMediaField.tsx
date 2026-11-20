// The editor's part of a custom exercise's photo, GIF or video, and its link (CustomExForm in
// sheets.tsx). The row follows #295's picture field (horusglez) — the thumb of the draft, a
// tinted Add/Change and a ghost Remove — and the link field is #246's (Vaibhav159).
//
// A picked file is turned into what the state keeps right here (lib/media-ingest.js: re-encoded
// or scrubbed, hashed, with a poster) and put into the local store as pending before the form is
// saved. That order is safe: an abandoned draft's files are unreferenced and the local clean-up
// takes them after an hour; the server marks an upload that nothing references yet and keeps it
// for its grace period, so the state push landing after the upload changes nothing.
//
// The file input accepts image/* and video/* and nothing more specific: iOS converts a HEIC
// photo to JPEG only when the page does not explicitly ask for HEIC, and every format is checked
// on its bytes anyway.
import * as stylex from '@stylexjs/stylex'
import { styles } from './CustomMediaField.styles.ts'
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import type { MediaRef } from '../lib/domain-types.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { mediaOf, fmtClip } from '../lib/media-refs.ts'
import { mediaStore } from '../lib/media-store.ts'

import { limitsFrom, fmtMB, MB } from '../lib/media-limits.ts'
import { CustomThumb } from './CustomMedia.tsx'
import { Row, Button } from './ui.tsx'
import Icon from './Icon.tsx'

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

const KIND_ICON: Partial<Record<MediaRef['kind'], string>> = { image: 'image', gif: 'play', video: 'play' }

/**
 * The picking half of a media field, shared by the custom-exercise editor and a workout's photos
 * and videos (WorkoutMedia.tsx) so both run the very same ingest and store path. pick(file)
 * turns a picked file into what the state keeps (lib/media-ingest.js: re-encoded or scrubbed,
 * hashed, with a poster), puts its files into the local store as pending, and resolves the
 * MediaRef — or null after it toasted why not. `note` is the dim line that says where the files
 * will live; `canAdd` is false where nothing could keep them (a server without media, or a
 * browser that cannot store them), `showAdd` false only where the button should not even show,
 * `storable` false where this browser cannot keep a file at all.
 */
export function useMediaPicker() {
  const user = useStore((s) => s.user)
  const config = useStore((s) => s.config)
  const [busy, setBusy] = useState(false)
  // 0 to 1 while a video is being made smaller before it is kept (lib/video-shrink.js), else null.
  const [shrinking, setShrinking] = useState<number | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  // Whether files picked here outlive the tab: false when IndexedDB is blocked and the store runs
  // in memory — then nothing is offered, since a saved exercise would point at nothing tomorrow.
  const [storable, setStorable] = useState(true)
  useEffect(() => {
    let alive = true
    mediaStore
      .ready()
      .then(() => {
        if (alive) setStorable(mediaStore.persistent)
      })
      .catch(() => {
        if (alive) setStorable(false)
      })
    return () => {
      alive = false
    }
  }, [])
  // Signed in to a server that answered without a `media` block: it predates the feature or has
  // MEDIA_UPLOADS=0. Nothing would ever reach it. A config not known yet (an offline start) is
  // not that answer — a file picked then waits here and goes up once the server is reached. A
  // guest in the browser is on that same server, and what it picks would be owed and never sent
  // once it signs up.
  const serverLacks = !!config && !config.media

  const pick = async (picked: Blob | null | undefined): Promise<MediaRef | null> => {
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
  // What a busy button says: how far the shrinking is, or that the file is being read.
  const busyLabel = busyText(shrinking)
  const note = !storable
    ? 'This browser cannot store photos or videos here.'
    : serverLacks
      ? 'Your server does not store photos and videos yet.'
      : !user
        ? 'Kept on this device only. Export with photos & videos keeps a copy.'
        : null
  return {
    pick,
    busy,
    busyLabel,
    shrinking,
    warning,
    setWarning,
    note,
    storable,
    showAdd: !serverLacks,
    canAdd: !busy && storable && !serverLacks,
  }
}

/** What the field changes: the media, or the link, one at a time. */
export type CustomMediaChange = { media: MediaRef | null } | { url: string }

export interface CustomMediaFieldProps {
  media: MediaRef | null | undefined
  url: string | null | undefined
  onChange: (change: CustomMediaChange) => void
}

export default function CustomMediaField({ media, url, onChange }: CustomMediaFieldProps) {
  const { pick, busy, busyLabel, warning, setWarning, note, showAdd, canAdd } = useMediaPicker()
  const fileRef = useRef<HTMLInputElement>(null)
  const m = mediaOf({ media })
  // The draft's files stay out of the local clean-up for as long as this form is open: its
  // one-hour grace would otherwise take a file picked in a form left open longer, and the saved
  // exercise would point at nothing.
  const mainHash = m?.hash,
    posterHash = m?.poster?.hash
  useEffect(() => {
    if (!mainHash) return undefined
    return mediaStore.hold([mainHash, posterHash])
  }, [mainHash, posterHash])

  const onFile = async (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files && ev.target.files[0]
    ev.target.value = '' // picking the same file again still fires onChange
    const got = await pick(file)
    if (got) onChange({ media: got })
  }

  // "0:07 · 2.4 MB": the length of a clip or an animation, and the size of the file itself (the
  // unit through the packs' own "{0} MB", so it reads Mo, МБ, م.ب where it should, and the
  // number with the language's own decimal mark).
  const sizeLine = m
    ? [
        m.dur != null && m.kind !== 'image' ? fmtClip(m.dur) : null,
        `${fmtMB(Math.max(0.1, m.size / MB), { fixed: true })} MB`,
      ]
        .filter(Boolean)
        .join(' · ')
    : null
  const subtitle: ReactNode = m ? (
    <span className={'cmf-sub ' + stylex.props(styles.cmfSub).className}>
      <Icon name={KIND_ICON[m.kind] ?? ''} />
      {sizeLine}
    </span>
  ) : (
    'Optional. A picture makes it easier to spot in a list.'
  )

  return (
    <div className={'cmf ' + stylex.props(styles.cmf).className}>
      <Row icon="image" iconTint="var(--blue)" title="Photo, GIF or video" subtitle={subtitle}>
        <div className="cmf-act">
          {m && (
            <span className="cmf-thumb">
              <CustomThumb ex={{ custom: true, media: m }} />
            </span>
          )}
          {/* Hidden on a server that will never take a file; shown but off where this browser
            cannot keep one, with the note below saying why. */}
          {showAdd && (
            <Button
              variant="tinted"
              size="sm"
              icon={busy ? undefined : 'image'}
              disabled={!canAdd}
              aria-label={busy ? undefined : nameIn('Photo, GIF or video', m ? 'Change' : 'Add')}
              onClick={() => fileRef.current?.click()}
            >
              {busy ? busyLabel : m ? 'Change' : 'Add'}
            </Button>
          )}
          {m && (
            <Button
              variant="ghost"
              size="sm"
              icon="xmark"
              aria-label={nameIn('Photo, GIF or video', 'Remove')}
              title="Remove"
              disabled={busy}
              onClick={() => {
                setWarning(null)
                onChange({ media: null })
              }}
            />
          )}
        </div>
      </Row>
      <input ref={fileRef} type="file" accept="image/*,video/*" hidden onChange={onFile} />
      {warning && <div className="small dim cmf-note">{warning}</div>}
      {note && <div className="small dim cmf-note">{note}</div>}
      <input
        className="input cmf-link"
        type="url"
        inputMode="url"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        dir={url ? 'ltr' : undefined}
        placeholder="Video or guide link (optional)"
        value={url || ''}
        onChange={(e) => onChange({ url: e.target.value })}
      />
    </div>
  )
}
