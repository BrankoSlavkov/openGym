/** @jsxImportSource @solidjs/web */
// The sheet every shared picture goes out through: a preview of the picture, 9:16 or 1:1, dark or
// light, and Share. the recap and Your year both use it,
// so a picture looks and leaves the same way wherever it was made. The picture is drawn on the
// device (`render`), shown before it goes anywhere, and handed to the share sheet as a PNG.
import { createEffect, createSignal, onSettled } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { Button, Segmented } from './ui.solid.ts'
import { openSolidSheet } from '../shell/solid-sheet.ts'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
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
type ShareCardProps = {
  title: JSX.Element
  render: (pref: CardPreference) => Blob | null | Promise<Blob | null>
  deps?: readonly unknown[]
  name: string
  shareTitle?: string
  close?: () => void
  toast?: Toast
  children?: JSX.Element
}

export default function ShareCardSheet(props: ShareCardProps) {
  const [pref, setPref] = createSignal(readPref())
  const [img, setImg] = createSignal<{ blob?: Blob; url?: string; failed?: boolean } | null>(null)
  const [busy, setBusy] = createSignal(false)
  let shown: string | null = null
  const set = (patch: Partial<CardPreference>) =>
    setPref((p) => {
      const next = { ...p, ...patch }
      writePref(next)
      return next
    })
  const redraw = createDepsMemo(
    () => [pref().format, pref().style, ...(props.deps ?? [])],
    () => Symbol(),
  )
  createEffect(redraw, () => {
    const value = pref()
    const render = props.render
    let alive = true
    Promise.resolve()
      .then(() => render(value))
      .then((blob) => {
        if (!alive) return
        if (!blob) {
          setImg((prev) => ({ ...prev, failed: true }))
          return
        }
        // The last picture stays up while the next one is drawn, so a toggle never blanks the sheet.
        if (shown) URL.revokeObjectURL(shown)
        shown = URL.createObjectURL(blob)
        setImg({ blob, url: shown })
      })
      .catch(() => {
        if (alive) setImg((prev) => ({ ...prev, failed: true }))
      })
    return () => {
      alive = false
    }
  })
  onSettled(() => () => {
    if (shown) URL.revokeObjectURL(shown)
  })
  const share = async (how = shareImage) => {
    const blob = img()?.blob
    if (!blob) return
    setBusy(true)
    const done = await how(blob, props.name, props.shareTitle, props.toast)
    setBusy(false)
    if (done !== false) props.close?.()
  }
  return (
    <>
      <h3>{props.title}</h3>
      <div class={'share-card share-' + pref().format}>
        {img()?.url ? (
          <img src={img()?.url} alt="Preview of the image to share" />
        ) : img()?.failed ? (
          <div class="share-card-ph small muted">Could not create the image</div>
        ) : (
          <div class="share-card-ph" aria-hidden="true" />
        )}
      </div>
      <div class="share-opts">
        <Segmented
          value={pref().format}
          onChange={(format) => set({ format })}
          options={[
            { value: 'story', label: 'Story 9:16' },
            { value: 'square', label: 'Square 1:1' },
          ]}
        />
        <Segmented
          value={pref().style}
          onChange={(style) => set({ style })}
          options={[
            { value: 'dark', icon: 'moon', label: 'Dark' },
            { value: 'light', icon: 'sun', label: 'Light' },
          ]}
        />
      </div>
      {props.children}
      <div class="sharew-actions">
        <Button icon="download" disabled={!img()?.blob || busy()} onClick={() => share(saveImage)}>
          Save image
        </Button>
        <Button variant="primary" icon="share" disabled={!img()?.blob || busy()} onClick={() => share()}>
          Share
        </Button>
      </div>
    </>
  )
}

export type ShareCardOptions = Omit<ShareCardProps, 'close' | 'children'>
export const shareCardSheet = (props: ShareCardOptions) =>
  openSolidSheet((close) => <ShareCardSheet {...props} close={close} />)
