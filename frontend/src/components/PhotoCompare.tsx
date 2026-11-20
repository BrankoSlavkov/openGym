// Comparing progress photos (#950): two to nine, oldest first. Two can be the before/after slider
// or side by side; more are side by side, in rows of at most three (lib/photo-compare.ts). Every
// cell has the same shape, the middle one of the set's, so they all stand at the same height; a
// photo of another shape is cropped and can be dragged to choose what shows. Share draws what is
// on the screen into one picture (lib/compare-image.js) for the share sheet. The photos are only
// ever shown here; sharing the picture is something the person does on purpose, and it goes
// through the phone's share sheet or a download, never to the server or the community library.
import { componentStyles } from './PhotoCompare.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './PhotoCompare.styles.ts'

import {
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type KeyboardEvent,
  type MutableRefObject,
  type PointerEvent,
  type SetStateAction,
} from 'react'
import type { MediaRef } from '../lib/domain-types.ts'
import type { Toast } from '../lib/share-image.ts'
import { fmtDate } from '../lib/format.ts'
import { compareRows, cellAspect, panBy, daysApart } from '../lib/photo-compare.ts'
import { useMediaUrl } from './CustomMedia.tsx'
import { Segmented } from './ui.tsx'
import Icon from './Icon.tsx'

const GAP = 6

/** A photo in the comparison (a progressPhotosOf() entry). */
export interface ComparePhoto {
  key: string
  d: string
  m: MediaRef
}
/** Where a cropped photo is pinned, 0 to 1 each way (lib/photo-compare.ts panBy). */
type Pos = { x?: number; y?: number }
type Size = { w: number; h: number }
// The object URL each photo is showing at, by key, for drawing the shared picture.
type Urls = MutableRefObject<Record<string, string | null>>

const posCss = (p: Pos | null | undefined) => `${((p?.x ?? 0.5) * 100).toFixed(1)}% ${((p?.y ?? 0.5) * 100).toFixed(1)}%`

/** The cell size that fits `rows` of cells of shape `aspect` into a w x h box. */
function fitCells(rows: readonly number[], aspect: number, w: number, h: number): Size {
  const cols = Math.max(1, ...rows),
    n = Math.max(1, rows.length)
  const byW = (w - GAP * (cols - 1)) / cols
  const byH = ((h - GAP * (n - 1)) / n) * aspect
  const cw = Math.max(0, Math.min(byW, byH))
  return { w: cw, h: cw / aspect }
}

interface CellProps {
  p: ComparePhoto
  size: Size
  pos: Pos | undefined
  onPos: (pos: Pos) => void
  urls: Urls
}

function Cell({ p, size, pos, onPos, urls }: CellProps) {
  const { url } = useMediaUrl(p.m)
  urls.current[p.key] = url
  const drag = useRef<{ x: number; y: number; pos: Pos | undefined } | null>(null)
  const down = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { x: e.clientX, y: e.clientY, pos }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d) return
    onPos(panBy(d.pos, e.clientX - d.x, e.clientY - d.y, p.m.width || 1, p.m.height || 1, size.w, size.h))
  }
  const up = () => {
    drag.current = null
  }
  return (
    <div
      className={'pcmp-cell ' + stylex.props(componentStyles.pcmpCell).className}
      style={{ width: size.w, height: size.h }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {url && <img src={url} alt="" draggable={false} style={{ objectPosition: posCss(pos) }} />}
      <span className="pp-pill">{fmtDate(p.d, true)}</span>
    </div>
  )
}

interface SliderProps {
  a: ComparePhoto
  b: ComparePhoto
  size: Size
  pos: Record<string, Pos>
  pct: number
  setPct: Dispatch<SetStateAction<number>>
  urls: Urls
}

function Slider({ a, b, size, pos, pct, setPct, urls }: SliderProps) {
  const before = useMediaUrl(a.m),
    after = useMediaUrl(b.m)
  urls.current[a.key] = before.url
  urls.current[b.key] = after.url
  const ref = useRef<HTMLDivElement>(null)
  const dragging = useRef(false)
  const at = (x: number) => {
    const r = ref.current?.getBoundingClientRect()
    if (r && r.width) setPct(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)))
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    dragging.current = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    at(e.clientX)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) at(e.clientX)
  }
  const up = () => {
    dragging.current = false
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setPct((v) => Math.max(0, v - 5))
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setPct((v) => Math.min(100, v + 5))
    }
  }
  return (
    <div
      className="pp-compare pcmp-slider"
      ref={ref}
      style={{ width: size.w, height: size.h }}
      role="slider"
      tabIndex={0}
      aria-label="Before and after"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      onKeyDown={onKey}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      {after.url && (
        <img
          className="pp-img"
          src={after.url}
          alt=""
          draggable={false}
          style={{ objectPosition: posCss(pos[b.key]) }}
        />
      )}
      {before.url && (
        <img
          className="pp-img"
          src={before.url}
          alt=""
          draggable={false}
          style={{ objectPosition: posCss(pos[a.key]), clipPath: `inset(0 ${100 - pct}% 0 0)` }}
        />
      )}
      <div className={'pp-handle ' + stylex.props(styles.ppHandle).className} style={{ left: pct + '%' }}>
        <div className={'pp-grip ' + stylex.props(styles.ppGrip).className} />
      </div>
      <span className="pp-pill pp-label-before">{fmtDate(a.d, true)}</span>
      <span className="pp-pill pp-label-after">{fmtDate(b.d, true)}</span>
    </div>
  )
}

/** `photos`: progressPhotosOf() entries, oldest first, two to nine. */
export interface PhotoCompareProps {
  /** Oldest first, two to nine. */
  photos: ComparePhoto[]
  close: () => void
  toast?: Toast
}

export default function PhotoCompare({ photos, close, toast }: PhotoCompareProps) {
  const two = photos.length === 2
  const [mode, setMode] = useState<'slider' | 'side'>(two ? 'slider' : 'side')
  const [pct, setPct] = useState(50)
  const [pos, setPos] = useState<Record<string, Pos>>({})
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [sharing, setSharing] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const urls: Urls = useRef<Record<string, string | null>>({})
  useLayoutEffect(() => {
    const el = stageRef.current
    if (!el) return undefined
    const read = () => setBox({ w: el.clientWidth, h: el.clientHeight })
    read()
    if (typeof ResizeObserver !== 'function') return undefined
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const slider = two && mode === 'slider'
  const rows = slider ? [1] : compareRows(photos.length)
  const aspect = cellAspect(photos.map((p) => p.m))
  const size = fitCells(rows, aspect, Math.max(0, box.w - 24), Math.max(0, box.h - 24))
  const first = photos[0],
    last = photos[photos.length - 1]
  if (!first || !last) return null
  const days = daysApart(first.d, last.d)
  const span = days > 0 ? (days === 1 ? `${days} day apart` : `${days} days apart`) : 'Same day'

  const share = async (save = false) => {
    if (sharing) return
    setSharing(true)
    try {
      const [{ renderCompare }, { shareImage, saveImage }] = await Promise.all([
        import('../lib/compare-image.ts'),
        import('../lib/share-image.ts'),
      ])
      const items = photos.flatMap((p) => {
        const url = urls.current[p.key]
        return url ? [{ url, label: fmtDate(p.d, true, true), pos: pos[p.key] }] : []
      })
      if (items.length < photos.length) {
        toast?.('Still loading the photos. Try again in a second.')
        return
      }
      const blob = await renderCompare({
        items,
        rows: slider ? [1] : rows,
        aspect,
        mode: slider ? 'slider' : 'side',
        pct,
        caption: span,
      })
      if (!blob) {
        toast?.('This device could not draw the picture.')
        return
      }
      await (save ? saveImage : shareImage)(blob, `opengym-progress-${first.d}-${last.d}.png`, 'Progress photos', toast)
    } finally {
      setSharing(false)
    }
  }

  let k = 0
  return (
    <div className="mviewer" role="dialog" aria-modal="true" aria-label="Compare photos">
      <div className="mviewer-bar">
        <button type="button" className="iconbtn" aria-label="Close" onClick={close}>
          <Icon name="xmark" />
        </button>
        <span className="mviewer-count">{span}</span>
        <span className={'mviewer-acts ' + stylex.props(styles.mviewerActs).className}>
          <button
            type="button"
            className="iconbtn"
            aria-label="Save image"
            disabled={sharing}
            onClick={() => share(true)}
          >
            <Icon name="download" />
          </button>
          <button
            type="button"
            className="iconbtn"
            aria-label="Share as image"
            disabled={sharing}
            onClick={() => share()}
          >
            <Icon name="share" />
          </button>
        </span>
      </div>
      {/* A photo has no reading direction: before stays on the left in Arabic too. */}
      <div
        className={'pcmp-stage ' + stylex.props(styles.pcmpStage).className}
        dir="ltr"
        ref={stageRef}
        data-swipe-ignore
      >
        {size.w > 0 &&
          (slider ? (
            <Slider a={first} b={last} size={size} pos={pos} pct={pct} setPct={setPct} urls={urls} />
          ) : (
            <div className={'pcmp-rows ' + stylex.props(styles.pcmpRows).className}>
              {rows.map((n, r) => (
                <div key={r} className={'pcmp-row ' + stylex.props(styles.pcmpRow).className} style={{ gap: GAP }}>
                  {photos.slice(k, (k += n)).map((p) => (
                    <Cell
                      key={p.key}
                      p={p}
                      size={size}
                      pos={pos[p.key]}
                      urls={urls}
                      onPos={(v) => setPos((cur) => ({ ...cur, [p.key]: v }))}
                    />
                  ))}
                </div>
              ))}
            </div>
          ))}
      </div>
      <div className={'pcmp-foot ' + stylex.props(componentStyles.pcmpFoot).className}>
        {two ? (
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'slider', label: 'Slider' },
              { value: 'side', label: 'Side by side' },
            ]}
          />
        ) : (
          <div className="small" style={{ opacity: 0.7, textAlign: 'center' }}>
            Drag a photo to move what shows.
          </div>
        )}
      </div>
    </div>
  )
}
