// "Share" on the finish summary and "Share as image" in a past workout's options (#453, redone in
// 1.4.5 after Sharan's post on Discord): the card drawn live on a canvas, four templates, your own
// photo behind the numbers (dragged and pinched into place), a switch per element and three sizes.
// The photo is one on this workout or one picked from the gallery or the camera; it is decoded
// here, painted onto the card and never leaves the device on its own. The exported PNG is a new
// picture, so no EXIF or GPS goes with it. Exercise stills and animations are never offered as a
// photo (licence, NOTICE.md). Layout and drawing live in lib/share-card.js.
import { componentStyles } from './ShareWorkout.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './ShareWorkout.styles.ts'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent, PointerEvent, WheelEvent } from 'react'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { exerciseNameFor } from '../lib/exercise-name.ts'
import { nameIn } from '../lib/a11y-name.ts'
import { EXIDX } from '../lib/exercises.ts'
import { countsWarmups, workoutDay } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'
import { streakInfo } from '../lib/streak.ts'
import { speedUnitOf } from '../lib/speed.ts'
import { workoutMediaOf } from '../lib/media-refs.ts'
import { mediaStore } from '../lib/media-store.ts'
import { fetchToStore } from '../lib/media-sync.ts'
import { makeCanvas, toPng, currentAccent, isRtl, shareImage, saveImage } from '../lib/share-image.ts'

import { viewAspect, CARD_FONT } from '../lib/workout-card.ts'
import { BRAND } from '../lib/card-draw.ts'
import {
  shareCardModel,
  layoutShareCard,
  drawShareCard,
  sharePalette,
  customPalette,
  pickedColor,
  shownElements,
  panBy,
  zoomTo,
  shadeFor,
  SHARE_TEMPLATES,
  SHARE_LOOKS,
  SHARE_FORMATS,
  SHARE_FORMAT_IDS,
  SHARE_BG_PRESETS,
  SHARE_INK_PRESETS,
  SHARE_HI_PRESETS,
  ZOOM_MAX,
} from '../lib/share-card.ts'
import { CustomThumb } from './CustomMedia.tsx'
import { Button, Segmented, Slider } from './ui.tsx'
import Icon from './Icon.tsx'
import type { AppState, MediaRef, Workout } from '../lib/domain-types.ts'
import type { BodyGeometry } from '../lib/body-geometry.ts'
import type { CardMeasure } from '../lib/workout-card.ts'
import type { ShareFormat, ShareLook, ShareTemplate } from '../lib/share-card.ts'

type Preference = { template: ShareTemplate; format: ShareFormat; look: ShareLook; bg: string; ink: string; hi: string }
type ElementId = keyof ReturnType<typeof shownElements>
type WorkoutPhoto = { key: string; file: MediaRef | NonNullable<MediaRef['poster']>; ref: MediaRef }
type Photo = Awaited<ReturnType<typeof decodePhoto>> & { key: string }
type Point = { x: number; y: number }

const toast = (m: string) => useUI.getState().toast(m)

// The template, size and look last used, per device. A sticker person keeps making stickers.
const PREF = 'og_share_workout'
// A colour pick: a preset's id or a custom #rrggbb (customPalette in lib/share-card.js).
const colorPick = (v: unknown, presets: readonly string[]) =>
  typeof v === 'string' && (presets.includes(v) || /^#[0-9a-f]{6}$/i.test(v)) ? v : 'auto'
export function readSharePref(): Preference {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(PREF) || '{}')
    if (v && typeof v === 'object') {
      return {
        template: SHARE_TEMPLATES.find((template) => 'template' in v && v.template === template) ?? 'classic',
        format: SHARE_FORMAT_IDS.find((format) => 'format' in v && v.format === format) ?? 'story',
        look: SHARE_LOOKS.find((look) => 'look' in v && v.look === look) ?? 'dark',
        bg: colorPick('bg' in v ? v.bg : undefined, SHARE_BG_PRESETS),
        ink: colorPick('ink' in v ? v.ink : undefined, SHARE_INK_PRESETS),
        hi: colorPick('hi' in v ? v.hi : undefined, SHARE_HI_PRESETS),
      }
    }
  } catch {
    /* Use the defaults when local preferences are unavailable. */
  }
  return { template: 'classic', format: 'story', look: 'dark', bg: 'auto', ink: 'auto', hi: 'auto' }
}

// The swatches of one colour row: what each preset is called and what it shows.
const BG_NAMED = { brand: BRAND.ink, black: '#000000', white: '#ffffff' }
const INK_NAMED = { white: '#ffffff', black: '#000000', brand: BRAND.green }
const HI_NAMED = { brand: BRAND.green, white: '#ffffff', black: '#000000' }
const SWATCH_LABEL = () => ({
  auto: 'Auto',
  brand: 'RepLedger dark',
  black: 'Black',
  white: 'White',
  accent: 'Accent',
  clear: 'See-through',
})
const INK_LABEL = () => ({ auto: 'Auto', white: 'White', black: 'Black', brand: 'RepLedger green' })
const HI_LABEL = () => ({ auto: 'Accent', brand: 'RepLedger green', white: 'White', black: 'Black' })

/** One row of colour swatches, with a custom colour at its end. Each swatch carries its name, not
 *  only its colour, so the row reads without colour vision. */
function ColorRow({
  title,
  value,
  presets,
  labels,
  named,
  acc,
  onPick,
}: {
  title: string
  value: string
  presets: readonly string[]
  labels: () => Record<string, string>
  named: Record<string, string>
  acc: string
  onPick: (choice: string) => void
}) {
  const custom = (value || '').startsWith('#')
  const names = labels()
  return (
    <div className="sharew-color" role="group" aria-label={title}>
      <div className="small muted sharew-h">{title}</div>
      <div className={'sharew-swatches ' + stylex.props(styles.sharewSwatches).className}>
        {presets.map((id) => {
          const c = id === 'auto' ? null : id === 'clear' ? null : pickedColor(id, named, acc)
          return (
            <button
              key={id}
              type="button"
              className={'sharew-sw' + (value === id ? ' on' : '')}
              aria-pressed={value === id}
              aria-label={nameIn(title, names[id] ?? id)}
              onClick={() => onPick(id)}
            >
              <span
                className={'sharew-dot' + (id === 'clear' ? ' is-clear' : id === 'auto' ? ' is-auto' : '')}
                style={c ? { background: c } : undefined}
                aria-hidden="true"
              />
              <span>{names[id] ?? id}</span>
            </button>
          )
        })}
        <label className={'sharew-sw' + (custom ? ' on' : '')}>
          <span
            className="sharew-dot is-custom"
            style={custom ? { background: value } : undefined}
            aria-hidden="true"
          />
          <span>Custom</span>
          <input
            type="color"
            className={'sharew-cpick ' + stylex.props(styles.sharewCpick).className}
            aria-label={`Custom colour for ${title}`}
            value={custom ? value : '#a3e635'}
            onChange={(e) => onPick(e.target.value)}
          />
        </label>
      </div>
    </div>
  )
}
/** The card's colours: the look's, with the sheet's own picks on top. */
const paletteOf = (pref: Preference, acc: string) =>
  customPalette(
    sharePalette(pref.template, pref.look, acc),
    { template: pref.template, bg: pref.bg, ink: pref.ink, hi: pref.hi },
    acc,
  )
function writePref(p: Preference) {
  try {
    localStorage.setItem(PREF, JSON.stringify(p))
  } catch {
    /* not remembered then */
  }
}

/** The element switches as the profile keeps them: a list of the ones turned off, and the muscle
 *  map's own older switch (shareMap) still honoured. */
export function hiddenOf(S: Pick<AppState, 'shareHide' | 'shareMap'>) {
  const hide = Array.isArray(S.shareHide) ? S.shareHide.filter((x) => typeof x === 'string') : []
  return S.shareMap === false ? [...new Set([...hide, 'map'])] : hide
}

const MAX_EDGE = 2400
// A file or blob as something a canvas can paint, its long edge cut to MAX_EDGE (a 48 MP photo
// would otherwise sit in memory at full size), turned upright by its EXIF on the way in.
async function decodePhoto(blob: Blob) {
  let bmp: ImageBitmap | HTMLImageElement | null = null
  try {
    bmp = await createImageBitmap(blob, { imageOrientation: 'from-image' })
  } catch {
    bmp = null
  }
  if (!bmp) {
    bmp = await new Promise<HTMLImageElement>((resolve, reject) => {
      const url = URL.createObjectURL(blob)
      const img = new Image()
      img.onload = () => {
        URL.revokeObjectURL(url)
        resolve(img)
      }
      img.onerror = () => {
        URL.revokeObjectURL(url)
        reject(new Error('decode'))
      }
      img.src = url
    })
  }
  const w = bmp.width || ('naturalWidth' in bmp ? bmp.naturalWidth : 0)
  const h = bmp.height || ('naturalHeight' in bmp ? bmp.naturalHeight : 0)
  if (!w || !h) throw new Error('decode')
  const s = Math.min(1, MAX_EDGE / Math.max(w, h))
  let image: CanvasImageSource = bmp
  let width = w
  let height = h
  if (s < 1) {
    width = Math.round(w * s)
    height = Math.round(h * s)
    const c = makeCanvas(width, height, CARD_FONT)
    if (c) {
      c.ctx.drawImage(bmp, 0, 0, width, height)
      image = c.canvas
      if ('close' in bmp) bmp.close()
    }
  }
  // How dark the lower half is decides how much the shade under the type darkens it.
  let shade = 0.7
  const probe = makeCanvas(24, 24, CARD_FONT)
  if (probe) {
    try {
      probe.ctx.drawImage(image, 0, height * 0.5, width, height * 0.5, 0, 0, 24, 24)
      shade = shadeFor(probe.ctx.getImageData(0, 0, 24, 24).data)
    } catch {
      /* a tainted canvas cannot happen with a local blob, but never fail on it */
    }
  }
  return { image, width, height, shade }
}

// The pictures on this workout that can go behind the card: its photos, and the poster of a
// video. Only the owner's own files: catalogue media is not on a workout record.
export function workoutPhotos(w: Workout): WorkoutPhoto[] {
  return workoutMediaOf(w)
    .map((m) =>
      m.kind === 'image'
        ? { key: m.hash, file: m, ref: m }
        : m.poster?.hash
          ? { key: m.poster.hash, file: m.poster, ref: m }
          : null,
    )
    .filter((p) => p !== null)
}

export default function ShareWorkout({ w, close }: { w: Workout; close?: () => void }) {
  const st = useStore((s) => s.S)
  const update = useStore((s) => s.update)
  const [pref, setPref] = useState(readSharePref)
  const [photo, setPhoto] = useState<Photo | null>(null)
  const [pan, setPan] = useState({ x: 0, y: 0, zoom: 1 })
  const [body, setBody] = useState<BodyGeometry | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState<string | null>(null)
  // What is switched on but did not fit this size (layoutShareCard's `left`), as "map,exercises".
  const [leftOut, setLeftOut] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const pickRef = useRef<HTMLInputElement>(null)
  const camRef = useRef<HTMLInputElement>(null)
  const set = (patch: Partial<Preference>) =>
    setPref((p) => {
      const next = { ...p, ...patch }
      writePref(next)
      return next
    })

  const day = workoutDay(w) || todayISO()
  const warmups = countsWarmups(st)
  const model = useMemo(
    () =>
      shareCardModel(w, {
        unit: st.unit,
        warmups,
        streak: streakInfo(st, day).current,
        state: st,
        speedUnit: speedUnitOf(st),
        nameOf: (e) => {
          const exercise = e.id ? EXIDX[e.id] : undefined
          const legacyName = 'n' in e && typeof e.n === 'string' ? e.n : undefined
          return exercise ? exerciseNameFor(exercise) : legacyName || e.id || ''
        },
      }),
    [w, st.unit, warmups, st.workouts, st.weekStart, day],
  ) // eslint-disable-line react-hooks/exhaustive-deps
  const hidden = hiddenOf(st)
  const show = shownElements(hidden)
  const photos = useMemo(() => workoutPhotos(w), [w])

  // The body drawing is ~90 KB and lazy everywhere else too (components/BodyMap.tsx).
  useEffect(() => {
    if (!model.levels || !show.map || body) return
    let alive = true
    import('../lib/body-geometry.ts')
      .then((m) => {
        if (alive) setBody(m.default)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [model.levels, show.map, body])

  const shape = body && model.levels ? body[st.body ?? 'male'] || body.male : null
  const draw = () => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const ctx = canvas.getContext?.('2d')
    if (!ctx) return null
    const measure: CardMeasure = (text, weight, size) => {
      ctx.font = `${weight} ${size}px ${CARD_FONT}`
      return ctx.measureText(String(text)).width
    }
    const layout = layoutShareCard(model, {
      template: pref.template,
      format: pref.format,
      show,
      measure,
      rtl: isRtl(),
      map: shape ? { aspect: viewAspect(shape.front) } : null,
      photo: !!photo,
    })
    const cut = (layout.left || []).join(',')
    if (cut !== leftOut) setLeftOut(cut)
    if (canvas.width !== layout.width) canvas.width = layout.width
    if (canvas.height !== layout.height) canvas.height = layout.height
    drawShareCard(ctx, layout, paletteOf(pref, currentAccent()), {
      map: shape && model.levels ? { body: shape, levels: model.levels } : null,
      photo: photo && pref.template === 'photo' ? { ...photo, pan } : null,
    })
    return layout
  }
  // One frame per change, however many pointer moves arrive in it.
  const frame = useRef(0)
  useEffect(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame.current)
  }) // every render: the canvas is the preview

  const usePhoto = async (load: () => Promise<Blob | null | undefined>, key: string) => {
    setLoading(key)
    try {
      const blob = await load()
      if (!blob) throw new Error('missing')
      const got = await decodePhoto(blob)
      setPhoto({ ...got, key })
      setPan({ x: 0, y: 0, zoom: 1 })
      if (pref.template !== 'photo') set({ template: 'photo' })
    } catch {
      toast('Could not open that photo.')
    } finally {
      setLoading(null)
    }
  }
  const fromWorkout = (p: WorkoutPhoto) =>
    usePhoto(async () => {
      const here = await mediaStore.get(p.key).catch(() => null)
      if (here?.blob) return here.blob
      await fetchToStore(p.key, p.file)
      return (await mediaStore.get(p.key))?.blob
    }, p.key)
  const onFile = (ev: ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0]
    ev.target.value = ''
    if (file) void usePhoto(async () => file, 'pick')
  }

  // Drag to move, pinch (or a wheel) to zoom. The photo follows the finger 1:1: a move on the
  // preview is scaled up to the card's own pixels.
  const pointers = useRef(new Map<number, Point>())
  const pinch = useRef<{ d: number; zoom: number } | null>(null)
  const canMove = pref.template === 'photo' && !!photo
  const toCard = () => {
    const c = canvasRef.current
    const r = c?.getBoundingClientRect()
    return c && r?.width ? c.width / r.width : 1
  }
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    if (!canMove) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      if (a && b) pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, zoom: pan.zoom }
    }
  }
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const prev = pointers.current.get(e.pointerId)
    if (!canMove || !photo || !prev) return
    const next = { x: e.clientX, y: e.clientY }
    pointers.current.set(e.pointerId, next)
    const F = SHARE_FORMATS[pref.format]
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()]
      if (!a || !b) return
      const d = Math.hypot(a.x - b.x, a.y - b.y)
      const zoom = pinch.current.zoom * (d / pinch.current.d)
      setPan((p) => zoomTo(p, zoom))
      return
    }
    const k = toCard()
    setPan((p) => panBy(p, (next.x - prev.x) * k, (next.y - prev.y) * k, photo.width, photo.height, F.width, F.height))
  }
  const onUp = (e: PointerEvent<HTMLCanvasElement>) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size < 2) pinch.current = null
  }
  const onWheel = (e: WheelEvent<HTMLCanvasElement>) => {
    if (!canMove) return
    setPan((p) => zoomTo(p, p.zoom * (e.deltaY < 0 ? 1.08 : 1 / 1.08)))
  }

  // Share opens the browser’s share panel. Save downloads the image.
  const share = async (how = shareImage) => {
    const canvas = canvasRef.current
    if (!canvas || !draw()) return
    setBusy(true)
    const blob = await toPng(canvas)
    if (!blob) {
      toast('Could not create the image')
      setBusy(false)
      return
    }
    const done = await how(
      blob,
      `opengym-workout-${day}${pref.template === 'sticker' ? '-sticker' : ''}.png`,
      w.name || 'RepLedger',
      toast,
    )
    setBusy(false)
    if (done !== false) close?.()
  }

  const toggle = (id: ElementId) =>
    update((s) => {
      if (id === 'map') {
        s.shareMap = !(s.shareMap !== false)
        s.shareHide = (s.shareHide || []).filter((x) => x !== 'map')
        return
      }
      const cur = new Set(Array.isArray(s.shareHide) ? s.shareHide : [])
      if (cur.has(id)) cur.delete(id)
      else cur.add(id)
      s.shareHide = [...cur]
    })
  // Only what this workout has: no map for pure cardio.
  const elements: [ElementId, string, boolean][] = [
    ['title', 'Title', !!model.title],
    ['date', 'Date', !!model.date],
    ['duration', 'Duration', model.stats.some((s) => s.id === 'duration')],
    ['volume', 'Volume', true],
    ['sets', 'Sets', true],
    ['prs', 'PRs', true],
    ['exercises', 'Exercises', model.lifts.length > 0],
    ['map', 'Muscle map', !!model.levels],
    ['streak', 'Streak', model.streak > 0],
    ['logo', 'Logo', true],
  ]

  const sticker = pref.template === 'sticker'
  const acc = currentAccent()
  const cutIds = leftOut ? leftOut.split(',') : []
  const clearBg = !sticker && pref.template !== 'photo' && pref.bg === 'clear'
  const aspect = sticker ? null : `${SHARE_FORMATS[pref.format].width} / ${SHARE_FORMATS[pref.format].height}`
  return (
    <div className="sharew">
      <h3>Share workout</h3>
      <div
        className={
          'sharew-stage' + (sticker ? ' is-sticker' : '') + (clearBg ? ' is-clear' : '') + (canMove ? ' can-move' : '')
        }
      >
        <canvas
          ref={canvasRef}
          className="sharew-canvas"
          width={1080}
          height={1920}
          style={aspect ? { aspectRatio: aspect } : undefined}
          role="img"
          aria-label="Preview of the image to share"
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          onWheel={onWheel}
        />
      </div>

      <Segmented
        className={'sharew-tpl ' + stylex.props(styles.sharewTpl).className}
        value={pref.template}
        onChange={(template) => set({ template })}
        options={[
          { value: 'classic', label: 'Classic' },
          { value: 'photo', label: 'Photo' },
          { value: 'lifts', label: 'Lifts' },
          { value: 'sticker', label: 'Sticker' },
        ]}
      />
      {sticker && (
        <p className="small muted sharew-hint">A see-through PNG. Lay it over a photo you already have in Instagram.</p>
      )}

      {pref.template === 'photo' && (
        <div className={'sharew-photo ' + stylex.props(styles.sharewPhoto).className}>
          <div className="sharew-pick" role="group" aria-label="Photo">
            {photos.map((p, i) => (
              <button
                key={p.key}
                type="button"
                className={'sharew-thumb' + (photo?.key === p.key ? ' on' : '')}
                aria-pressed={photo?.key === p.key}
                aria-label={`Photo ${i + 1} of this workout`}
                disabled={!!loading}
                onClick={() => fromWorkout(p)}
              >
                <CustomThumb ex={{ custom: true, media: p.ref }} />
              </button>
            ))}
            <button type="button" className="sharew-add" disabled={!!loading} onClick={() => pickRef.current?.click()}>
              <Icon name="image" />
              <span>{loading === 'pick' ? 'Opening…' : 'Choose photo'}</span>
            </button>
            <button type="button" className="sharew-add" disabled={!!loading} onClick={() => camRef.current?.click()}>
              <Icon name="camera" />
              <span>Take photo</span>
            </button>
          </div>
          <input ref={pickRef} type="file" accept="image/*" hidden onChange={onFile} />
          <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={onFile} />
          {photo ? (
            <div className={'sharew-zoom ' + stylex.props(componentStyles.sharewZoom).className}>
              <Icon name="image" className="muted" />
              <Slider
                value={pan.zoom}
                min={1}
                max={ZOOM_MAX}
                step={0.01}
                onChange={(z) => setPan((p) => zoomTo(p, z))}
                ariaLabel="Zoom"
              />
              <Button variant="plain" icon="reset" onClick={() => setPan({ x: 0, y: 0, zoom: 1 })} aria-label="Reset" />
              <Button variant="plain" icon="trash" onClick={() => setPhoto(null)} aria-label="Remove photo" />
            </div>
          ) : null}
          <p className="small muted sharew-hint">
            {photo
              ? 'Drag to move it, pinch to zoom. The photo never leaves this device on its own.'
              : 'Pick one of yours. It stays on this device.'}
          </p>
        </div>
      )}

      <div className="share-opts">
        {!sticker && (
          <Segmented
            value={pref.format}
            onChange={(format) => set({ format })}
            options={[
              { value: 'story', label: 'Story 9:16' },
              { value: 'portrait', label: 'Portrait 4:5' },
              { value: 'square', label: 'Square 1:1' },
            ]}
          />
        )}
        {pref.template !== 'photo' && (
          <Segmented
            value={pref.look}
            onChange={(look) => set({ look })}
            options={[
              { value: 'dark', icon: 'moon', label: 'Dark' },
              { value: 'light', icon: 'sun', label: 'Light' },
              { value: 'accent', label: 'Accent' },
            ]}
          />
        )}
      </div>

      {/* Colours of one's own (beta 11-08). The background only where the card has paper of
        its own; the logo always keeps the brand, on its badge where the paper is not its own. */}
      <div className={'sharew-colors ' + stylex.props(styles.sharewColors).className}>
        {(pref.template === 'classic' || pref.template === 'lifts') && (
          <ColorRow
            title="Background"
            value={pref.bg}
            presets={SHARE_BG_PRESETS}
            labels={SWATCH_LABEL}
            named={BG_NAMED}
            acc={acc}
            onPick={(bg) => set({ bg })}
          />
        )}
        <ColorRow
          title="Text"
          value={pref.ink}
          presets={SHARE_INK_PRESETS}
          labels={INK_LABEL}
          named={INK_NAMED}
          acc={acc}
          onPick={(ink) => set({ ink })}
        />
        <ColorRow
          title="Highlights"
          value={pref.hi}
          presets={SHARE_HI_PRESETS}
          labels={HI_LABEL}
          named={HI_NAMED}
          acc={acc}
          onPick={(hi) => set({ hi })}
        />
        {pref.bg === 'clear' && (pref.template === 'classic' || pref.template === 'lifts') && (
          <p className="small muted sharew-hint">
            A see-through PNG: only the type, the tiles and the logo. Lay it over anything.
          </p>
        )}
      </div>

      <div className="small muted sharew-h">On the card</div>
      <div className="sharew-els">
        {elements
          .filter(([, present]) => present)
          .map(([id, label]) => {
            const cut = show[id] && cutIds.includes(id)
            return (
              <button
                key={id}
                type="button"
                className={'chip' + (show[id] ? ' on' : '') + (cut ? ' cut' : '')}
                aria-pressed={show[id]}
                aria-description={cut ? 'Doesn’t fit on this size' : undefined}
                onClick={() => toggle(id)}
              >
                {cut && <Icon name="warning" />}
                {label}
              </button>
            )
          })}
      </div>
      {/* Honest about what fits together (beta 11-08): what is on but left out is named. */}
      <p className={'small sharew-hint sharew-fit' + (cutIds.length ? ' warn' : ' muted')} aria-live="polite">
        {cutIds.length
          ? `No room for ${cutIds.map((id) => elements.find((e) => e[0] === id)?.[1] || id).join(', ')} on this size. Try Story, or switch something else off.`
          : 'Everything that’s on fits on the card.'}
      </p>

      <div className="sharew-actions">
        <Button icon="download" disabled={busy} onClick={() => share(saveImage)}>
          Save image
        </Button>
        <Button variant="primary" icon="share" disabled={busy} onClick={() => share()}>
          Share
        </Button>
      </div>
    </div>
  )
}
