/** @jsxImportSource @solidjs/web */
// Framing a picked photo for the profile picture (migration-plan.md, D1; was AvatarCropSheet in
// Avatar.tsx): drag, pinch, the wheel, the slider or the keyboard move and zoom it inside a round
// crop; "Use this photo" draws it into a 256 px square and keeps it in the media store like any other
// photo of the profile.
import { createMemo, createSignal, onCleanup, onSettled, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { mediaStore } from '../../lib/media-store.ts'
import {
  setAvatarPhoto,
  clampCrop,
  coverScale,
  zoomAround,
  ZOOM_MAX,
  openAvatarImage,
  renderAvatar,
  type AvatarWorkingCopy,
  type Crop,
} from '../../lib/avatar.ts'
import { mediaErrorText } from '../media-picker-core.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../Avatar.styles.ts'
import Icon from '../Icon.solid.tsx'
import Button from '../Button.solid.tsx'

const toast = (m: string) => useUI.getState().toast(m)
const VIEW = 264 // px, the crop viewport: fits a 320 px phone inside the sheet's padding

/** The sentence for a picked file that cannot be a picture. */
export function avatarErrorText(e: unknown) {
  if (e && typeof e === 'object' && 'code' in e && e.code === 'type')
    return 'That isn’t a photo. Try a JPEG, PNG, WebP or HEIC.'
  return mediaErrorText(e)
}

interface Point {
  x: number
  y: number
}

export function AvatarCropSheet(props: { file: File; close: () => void }) {
  const [pic, setPic] = createSignal<AvatarWorkingCopy | null>(null)
  const [crop, setCrop] = createSignal<Crop>({ x: 0, y: 0, zoom: 1 })
  const [busy, setBusy] = createSignal(false)
  let canvas: HTMLCanvasElement | undefined
  let view: HTMLDivElement | undefined
  const pointers = new Map<number, Point>()
  let pinch: { dist: number; mid: Point } | null = null

  // The picked file, opened once for the sheet's life and let go when it closes.
  let alive = true
  let opened: AvatarWorkingCopy | null = null
  const file = untrack(() => props.file)
  void (async () => {
    try {
      opened = await openAvatarImage(file)
      if (!alive) return opened.close()
      const c = canvas
      if (c) {
        c.width = opened.width
        c.height = opened.height
        c.getContext('2d')?.drawImage(opened.source, 0, 0)
      }
      setPic(opened)
    } catch (e) {
      if (!alive) return
      props.close()
      toast(avatarErrorText(e))
    }
  })()
  onCleanup(() => {
    alive = false
    opened?.close()
    if (canvas) {
      canvas.width = 0
      canvas.height = 0
    }
  })

  const set = (next: Crop) => {
    const p = pic()
    setCrop(p ? clampCrop(p, VIEW, next) : next)
  }
  // A point of the viewport, from its centre, in CSS px.
  const local = (e: { clientX: number; clientY: number }): Point => {
    if (!view) return { x: 0, y: 0 }
    const r = view.getBoundingClientRect()
    return { x: e.clientX - r.left - r.width / 2, y: e.clientY - r.top - r.height / 2 }
  }
  const onDown = (e: PointerEvent & { currentTarget: HTMLDivElement }) => {
    if (!pic()) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    pointers.set(e.pointerId, local(e))
    pinch = null
  }
  const onMove = (e: PointerEvent) => {
    const p0 = pic()
    const prev = pointers.get(e.pointerId)
    if (!p0 || !prev) return
    const p = local(e)
    pointers.set(e.pointerId, p)
    if (pointers.size === 1) {
      setCrop((c) => clampCrop(p0, VIEW, { ...c, x: c.x + p.x - prev.x, y: c.y + p.y - prev.y }))
      return
    }
    const [a, b] = [...pointers.values()]
    if (!a || !b) return
    const dist = Math.hypot(a.x - b.x, a.y - b.y)
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    const last = pinch
    pinch = { dist, mid }
    if (!last || !last.dist) return
    setCrop((c) => {
      const z = zoomAround(p0, VIEW, c, dist / last.dist, mid.x, mid.y)
      return clampCrop(p0, VIEW, { ...z, x: z.x + mid.x - last.mid.x, y: z.y + mid.y - last.mid.y })
    })
  }
  const onUp = (e: PointerEvent) => {
    pointers.delete(e.pointerId)
    pinch = null
  }
  // Zoom is wheel-only on a desktop; keep the page from scrolling under it (passive: false).
  onSettled(() => {
    const el = view
    if (!el) return
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const p0 = pic()
      if (!p0) return
      const p = local(e)
      setCrop((c) => zoomAround(p0, VIEW, c, Math.exp(-e.deltaY / 400), p.x, p.y))
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => el.removeEventListener('wheel', wheel)
  })
  const onKey = (e: KeyboardEvent) => {
    const p0 = pic()
    if (!p0) return
    const step = e.shiftKey ? 40 : 10
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [step, 0],
      ArrowRight: [-step, 0],
      ArrowUp: [0, step],
      ArrowDown: [0, -step],
    }
    const move = Object.hasOwn(moves, e.key) ? moves[e.key] : undefined
    const c = crop()
    if (move) {
      e.preventDefault()
      set({ ...c, x: c.x + move[0], y: c.y + move[1] })
      return
    }
    if (e.key === '+' || e.key === '=') {
      e.preventDefault()
      setCrop(zoomAround(p0, VIEW, c, 1.15))
    }
    if (e.key === '-' || e.key === '_') {
      e.preventDefault()
      setCrop(zoomAround(p0, VIEW, c, 1 / 1.15))
    }
  }

  const save = async () => {
    const p0 = pic()
    if (!p0 || busy()) return
    setBusy(true)
    try {
      const out = await renderAvatar(p0, VIEW, crop())
      // Pending: the sync sends it to a server that keeps avatars (media.avatar); anywhere else it
      // stays here, which is all a phone without a server or a guest needs.
      await mediaStore.put(out.media.hash, out.blob, { mime: out.media.mime, pending: true })
      useStore.getState().update((s) => {
        setAvatarPhoto(s, out.media)
      })
      props.close()
      toast('Picture set. Looking sharp.')
    } catch (e) {
      toast(avatarErrorText(e))
      setBusy(false)
    }
  }

  const imgStyle = createMemo(() => {
    const p = pic()
    if (!p) return { display: 'none' }
    const c = crop()
    const s = coverScale(p, VIEW) * c.zoom
    const tx = VIEW / 2 - (p.width * s) / 2 + c.x
    const ty = VIEW / 2 - (p.height * s) / 2 + c.y
    return { width: `${p.width}px`, height: `${p.height}px`, transform: `translate3d(${tx}px, ${ty}px, 0) scale(${s})` }
  })
  return (
    <>
      <h3>Frame your best side</h3>
      <div class="muted small av-crop-hint">Drag to move, pinch or slide to zoom.</div>
      <div
        ref={(el) => (view = el)}
        class={['av-crop', { loading: !pic() }]}
        style={{ width: `${VIEW}px`, height: `${VIEW}px` }}
        data-nodrag
        tabindex={0}
        role="img"
        aria-label="Photo crop. Arrow keys move it, plus and minus zoom."
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
      >
        <canvas ref={(el) => (canvas = el)} {...sx('av-crop-img', styles.avCropImg)} style={imgStyle()} />
        <span {...sx('av-crop-ring', styles.avCropRing)} aria-hidden="true" />
      </div>
      <label {...sx('av-zoom', componentStyles.avZoom)}>
        <Icon name="minus" />
        <input
          type="range"
          min="1"
          max={ZOOM_MAX}
          step="0.01"
          value={crop().zoom}
          disabled={!pic()}
          aria-label="Zoom"
          onInput={(e) => {
            const p0 = pic()
            const v = Number(e.currentTarget.value)
            setCrop((c) => (p0 ? zoomAround(p0, VIEW, c, v / c.zoom) : c))
          }}
        />
        <Icon name="plus" />
      </label>
      <Button variant="primary" onClick={save} disabled={!pic() || busy()}>
        {busy() ? 'Loading…' : 'Use this photo'}
      </Button>
      <div style={{ height: '6px' }} />
      <Button variant="ghost" class="dim" onClick={() => props.close()}>
        Cancel
      </Button>
    </>
  )
}
