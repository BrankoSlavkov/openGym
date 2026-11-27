// The sheet every shared picture goes out through: a preview of the picture, 9:16 or 1:1, dark or
// light, and Share. The workout card (after a workout, and in History) and Your year both use it,
// so a picture looks and leaves the same way wherever it was made. The picture is drawn on the
// device (`render`), shown before it goes anywhere, and handed to the share sheet as a PNG.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Button, Segmented } from './ui.tsx'
import { useUI } from '../store/useUI.ts'
import { shareImage, saveImage, type Toast } from '../lib/share-image.ts'

import { FORMAT_IDS, STYLE_IDS, type CardFormat, type CardStyle } from '../lib/card-draw.ts'

// The last format and look picked, per device: a person who posts Stories keeps posting Stories.
const PREF = 'og_share_card'
type CardPreference = { format: CardFormat; style: CardStyle }
function readPref(): CardPreference {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PREF) || '{}')
    if (v && typeof v === 'object') {
      return {
        format: FORMAT_IDS.find((format) => 'format' in v && v.format === format) ?? 'story',
        style: STYLE_IDS.find((style) => 'style' in v && v.style === style) ?? 'dark',
      }
    }
  } catch {
    /* Use the default when local preferences are unavailable. */
  }
  return { format: 'story', style: 'dark' }
}
function writePref(p: CardPreference) {
  try {
    localStorage.setItem(PREF, JSON.stringify(p))
  } catch {
    /* no storage: not remembered */
  }
}

/**
 * `render({ format, style })` resolves to a PNG blob (or null when it could not be drawn); `deps`
 * are what else should redraw it (a switch in `children`). `name` is the file name, `shareTitle`
 * what the share sheet is told it is.
 */
export default function ShareCardSheet({ title, render, deps = [], name, shareTitle, close, toast, children }: {
  title: ReactNode
  render: (pref: CardPreference) => Blob | null | Promise<Blob | null>
  deps?: readonly unknown[]
  name: string
  shareTitle?: string
  close?: () => void
  toast?: Toast
  children?: ReactNode
}) {
  const [pref, setPref] = useState(readPref)
  const [img, setImg] = useState<{ blob?: Blob; url?: string; failed?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const shown = useRef<string | null>(null)
  const set = (patch: Partial<CardPreference>) =>
    setPref((p) => {
      const next = { ...p, ...patch }
      writePref(next)
      return next
    })
  useEffect(() => {
    let alive = true
    Promise.resolve()
      .then(() => render(pref))
      .then((blob) => {
        if (!alive) return
        if (!blob) {
          setImg((prev) => ({ ...prev, failed: true }))
          return
        }
        // The last picture stays up while the next one is drawn, so a toggle never blanks the sheet.
        if (shown.current) URL.revokeObjectURL(shown.current)
        shown.current = URL.createObjectURL(blob)
        setImg({ blob, url: shown.current })
      })
      .catch(() => {
        if (alive) setImg((prev) => ({ ...prev, failed: true }))
      })
    return () => {
      alive = false
    }
  }, [pref.format, pref.style, ...deps]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(
    () => () => {
      if (shown.current) URL.revokeObjectURL(shown.current)
    },
    [],
  )
  const share = async (how = shareImage) => {
    if (!img?.blob) return
    setBusy(true)
    const done = await how(img.blob, name, shareTitle, toast)
    setBusy(false)
    if (done !== false) close?.()
  }
  return (
    <>
      <h3>{title}</h3>
      <div className={'share-card share-' + pref.format}>
        {img?.url ? (
          <img src={img.url} alt="Preview of the image to share" />
        ) : img?.failed ? (
          <div className="share-card-ph small muted">Could not create the image</div>
        ) : (
          <div className="share-card-ph" aria-hidden="true" />
        )}
      </div>
      <div className="share-opts">
        <Segmented
          value={pref.format}
          onChange={(format) => set({ format })}
          options={[
            { value: 'story', label: 'Story 9:16' },
            { value: 'square', label: 'Square 1:1' },
          ]}
        />
        <Segmented
          value={pref.style}
          onChange={(style) => set({ style })}
          options={[
            { value: 'dark', icon: 'moon', label: 'Dark' },
            { value: 'light', icon: 'sun', label: 'Light' },
          ]}
        />
      </div>
      {children}
      <div className="sharew-actions">
        <Button icon="download" disabled={!img?.blob || busy} onClick={() => share(saveImage)}>
          Save image
        </Button>
        <Button variant="primary" icon="share" disabled={!img?.blob || busy} onClick={() => share()}>
          Share
        </Button>
      </div>
    </>
  )
}

/** The sheet opened from Solid code (the year and month stories, Wrapped.solid.tsx), which cannot
    draw this React component itself: the same props, `close` given by the sheet. F-prep converts it. */
export const shareCardSheet = (props: Omit<Parameters<typeof ShareCardSheet>[0], 'close' | 'children'>) =>
  useUI.getState().openSheet((close) => <ShareCardSheet {...props} close={close} />)
