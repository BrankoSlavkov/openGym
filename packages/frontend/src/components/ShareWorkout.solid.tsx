/** @jsxImportSource @solidjs/web */
// "Share" on the finish summary and "Share as image" in a past workout's options (#453, redone in
// 1.4.5 after Sharan's post on Discord): the card drawn live on a canvas, four templates, your own
// photo behind the numbers (dragged and pinched into place), a switch per element and three sizes.
// The photo is one on this workout or one picked from the gallery or the camera; it is decoded
// here, painted onto the card and never leaves the device on its own. The exported PNG is a new
// picture, so no EXIF or GPS goes with it. Exercise stills and animations are never offered as a
// photo (licence, NOTICE.md). Layout and drawing live in lib/share-card.js.
import { createEffect, createMemo, createSignal, For, Show, untrack } from 'solid-js'
import { sx } from '../solid/sx.ts'
import { styles } from './ShareWorkout.styles.ts'
import { createDepsMemo } from '../solid/create-deps-memo.ts'
import { createProfileView } from '../solid/create-profile-view.ts'
import { STATS_FIELDS } from '../views/stats/stats-fields.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { workoutDay } from '../lib/history.ts'
import { todayISO } from '../lib/format.ts'
import { toPng, currentAccent, isRtl, shareImage, saveImage } from '../lib/share-image.ts'
import { viewAspect, CARD_FONT, type CardMeasure } from '../lib/workout-card.ts'
import { layoutShareCard, drawShareCard, shownElements, SHARE_FORMATS, zoomTo } from '../lib/share-card.ts'
import { Button, Segmented } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import type { Workout } from '../lib/domain-types.ts'
import type { BodyGeometry } from '../lib/body-geometry.ts'
import { ShareWorkoutPhotos } from './ShareWorkoutPhotos.solid.tsx'
import { ShareWorkoutOptions } from './ShareWorkoutOptions.solid.tsx'
import { createPhotoGestures } from './share-photo-gestures.ts'
import {
  readSharePref,
  writePref,
  workoutPhotos,
  hiddenOf,
  decodePhoto,
  modelOf,
  elementsOf,
  paletteOf,
  type ElementId,
  type Photo,
  type Preference,
} from './share-workout.ts'

const toast = (m: string) => useUI.getState().toast(m)

export default function ShareWorkout(props: { w: Workout; close?: () => void }) {
  const profile = useStore.select((s) => s.S)
  const accent = useStore.select((s) => s.S.accent)
  const update = useStore.getState().update
  const [pref, setPref] = createSignal(readSharePref())
  const [photo, setPhoto] = createSignal<Photo | null>(null)
  const [pan, setPan] = createSignal({ x: 0, y: 0, zoom: 1 })
  const [body, setBody] = createSignal<BodyGeometry | null>(null)
  const [busy, setBusy] = createSignal(false)
  const [loading, setLoading] = createSignal<string | null>(null)
  const [leftOut, setLeftOut] = createSignal('')
  let canvasRef: HTMLCanvasElement | undefined

  const set = (patch: Partial<Preference>) =>
    setPref((p) => {
      const next = { ...p, ...patch }
      writePref(next)
      return next
    })

  const day = createMemo(() => workoutDay(props.w) || todayISO())
  const modelState = createProfileView(profile, [
    ...STATS_FIELDS.streak,
    'unit',
    'volumeWarmups',
    'speedUnit',
    'exUnit',
    'customEx',
    'exAliases',
    'exShownName',
  ])
  const model = createMemo(() => modelOf(props.w, modelState(), day()))
  const show = createDepsMemo(
    () => [profile().shareHide, profile().shareMap],
    () => shownElements(hiddenOf(profile())),
  )
  const photos = createMemo(() => workoutPhotos(props.w))
  const bodyType = useStore.select((s) => s.S.body)

  // The body drawing stays lazy, and is only needed with the muscle map visible.
  const needsBody = createMemo(() => !!model().levels && show().map && !body())
  createEffect(needsBody, (needed) => {
    if (!needed) return
    let alive = true
    import('../lib/body-geometry.ts')
      .then((m) => {
        if (alive) setBody(m.default)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  })
  const shape = createMemo(() => {
    const geometry = body()
    return geometry && model().levels ? geometry[bodyType() ?? 'male'] || geometry.male : null
  })
  const draw = () => {
    const canvas = canvasRef
    if (!canvas) return null
    const ctx = canvas.getContext?.('2d')
    if (!ctx) return null
    const measure: CardMeasure = (text, weight, size) => {
      ctx.font = `${weight} ${size}px ${CARD_FONT}`
      return ctx.measureText(String(text)).width
    }
    const preference = pref()
    const picture = photo()
    const geometry = shape()
    const data = model()
    const layout = layoutShareCard(data, {
      template: preference.template,
      format: preference.format,
      show: show(),
      measure,
      rtl: isRtl(),
      map: geometry ? { aspect: viewAspect(geometry.front) } : null,
      photo: !!picture,
    })
    const cut = (layout.left || []).join(',')
    setLeftOut(cut)
    if (canvas.width !== layout.width) canvas.width = layout.width
    if (canvas.height !== layout.height) canvas.height = layout.height
    drawShareCard(ctx, layout, paletteOf(preference, currentAccent()), {
      map: geometry && data.levels ? { body: geometry, levels: data.levels } : null,
      photo: picture && preference.template === 'photo' ? { ...picture, pan: pan() } : null,
    })
    return layout
  }

  // One frame per change, however many pointer moves arrive in it.
  const redraw = createDepsMemo(
    () => [model(), pref(), show(), shape(), photo(), pan(), accent()],
    () => Symbol(),
  )
  createEffect(redraw, () => {
    const frame = requestAnimationFrame(() => {
      draw()
    })
    return () => cancelAnimationFrame(frame)
  })
  const usePhoto = async (load: () => Promise<Blob | null | undefined>, key: string) => {
    setLoading(key)
    try {
      const blob = await load()
      if (!blob) throw new Error('missing')
      const got = await decodePhoto(blob)
      setPhoto({ ...got, key })
      setPan({ x: 0, y: 0, zoom: 1 })
      if (pref().template !== 'photo') set({ template: 'photo' })
    } catch {
      toast('Could not open that photo.')
    } finally {
      setLoading(null)
    }
  }
  const gestures = createPhotoGestures(() => canvasRef, pref, photo, pan, setPan)
  // Share opens the browser’s share panel. Save downloads the image.
  const share = async (how = shareImage) => {
    const canvas = canvasRef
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
      `opengym-workout-${day()}${pref().template === 'sticker' ? '-sticker' : ''}.png`,
      props.w.name || 'RepLedger',
      toast,
    )
    setBusy(false)
    if (done !== false) props.close?.()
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

  const elements = createMemo(() => elementsOf(model()))
  const sticker = () => pref().template === 'sticker'
  const cutIds = createMemo(() => (leftOut() ? leftOut().split(',') : []))
  const clearBg = () => !sticker() && pref().template !== 'photo' && pref().bg === 'clear'
  const aspect = () =>
    sticker() ? null : `${SHARE_FORMATS[pref().format].width} / ${SHARE_FORMATS[pref().format].height}`
  return (
    <div class="sharew">
      <h3>Share workout</h3>
      <div
        class={
          'sharew-stage' +
          (sticker() ? ' is-sticker' : '') +
          (clearBg() ? ' is-clear' : '') +
          (gestures.canMove() ? ' can-move' : '')
        }
      >
        <canvas
          ref={(el) => (canvasRef = el)}
          class="sharew-canvas"
          width={1080}
          height={1920}
          style={aspect() ? { 'aspect-ratio': aspect()! } : undefined}
          role="img"
          aria-label="Preview of the image to share"
          onPointerDown={gestures.onDown}
          onPointerMove={gestures.onMove}
          onPointerUp={gestures.onUp}
          onPointerCancel={gestures.onUp}
          onWheel={gestures.onWheel}
        />
      </div>

      <Segmented
        class={'sharew-tpl ' + sx(null, styles.sharewTpl).class}
        value={pref().template}
        onChange={(template) => set({ template })}
        options={[
          { value: 'classic', label: 'Classic' },
          { value: 'photo', label: 'Photo' },
          { value: 'lifts', label: 'Lifts' },
          { value: 'sticker', label: 'Sticker' },
        ]}
      />
      {sticker() && (
        <p class="small muted sharew-hint">A see-through PNG. Lay it over a photo you already have in Instagram.</p>
      )}

      <Show when={pref().template === 'photo'}>
        <ShareWorkoutPhotos
          photos={photos()}
          photo={photo()}
          zoom={pan().zoom}
          loading={loading()}
          usePhoto={usePhoto}
          onZoom={(zoom) => setPan((p) => zoomTo(p, zoom))}
          onReset={() => setPan({ x: 0, y: 0, zoom: 1 })}
          onRemove={() => setPhoto(null)}
        />
      </Show>
      <ShareWorkoutOptions pref={pref()} accent={currentAccent()} set={set} />

      <div class="small muted sharew-h">On the card</div>
      <div class="sharew-els">
        <For each={elements().filter(([, present]) => present)} keyed={([id]) => id}>
          {(element) => {
            const id = untrack(() => element()[0])
            const cut = () => show()[id] && cutIds().includes(id)
            return (
              <button
                type="button"
                class={'chip' + (show()[id] ? ' on' : '') + (cut() ? ' cut' : '')}
                aria-pressed={show()[id] ? 'true' : 'false'}
                aria-description={cut() ? 'Doesn’t fit on this size' : undefined}
                onClick={() => toggle(id)}
              >
                <Show when={cut()}>
                  <Icon name="warning" />
                </Show>
                {element()[1]}
              </button>
            )
          }}
        </For>
      </div>
      {/* Honest about what fits together (beta 11-08): what is on but left out is named. */}
      <p class={'small sharew-hint sharew-fit' + (cutIds().length ? ' warn' : ' muted')} aria-live="polite">
        {cutIds().length
          ? `No room for ${cutIds()
              .map((id) => elements().find((e) => e[0] === id)?.[1] || id)
              .join(', ')} on this size. Try Story, or switch something else off.`
          : 'Everything that’s on fits on the card.'}
      </p>

      <div class="sharew-actions">
        <Button icon="download" disabled={busy()} onClick={() => share(saveImage)}>
          Save image
        </Button>
        <Button variant="primary" icon="share" disabled={busy()} onClick={() => share()}>
          Share
        </Button>
      </div>
    </div>
  )
}
