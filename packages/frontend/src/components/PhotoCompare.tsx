/** @jsxImportSource @solidjs/web */
// The same crop and layout drive the viewer and the image it shares (lib/compare-image.ts).
import { createMemo, createSignal, onSettled, Show, untrack } from 'solid-js'
import type { Toast } from '../lib/share-image.ts'
import { fmtDate } from '../lib/format.ts'
import { compareRows, cellAspect, daysApart } from '../lib/photo-compare.ts'
import { sx } from '../solid/sx.ts'
import { Segmented } from './ui.solid.ts'
import Icon from './Icon.solid.tsx'
import { componentStyles, styles } from './PhotoCompare.styles.ts'
import CompareStage, {
  GAP,
  type ComparePhoto,
  type Pos,
  type Size,
  type Urls,
} from './photo-compare/CompareStage.solid.tsx'

/** The cell size that fits rows of shape aspect into a w × h box. */
function fitCells(rows: readonly number[], aspect: number, w: number, h: number): Size {
  const cols = Math.max(1, ...rows)
  const n = Math.max(1, rows.length)
  const byW = (w - GAP * (cols - 1)) / cols
  const byH = ((h - GAP * (n - 1)) / n) * aspect
  const cw = Math.max(0, Math.min(byW, byH))
  return { w: cw, h: cw / aspect }
}

interface PhotoCompareProps {
  /** Oldest first, two to nine. */
  photos: ComparePhoto[]
  close: () => void
  toast?: Toast
}

export default function PhotoCompare(props: PhotoCompareProps) {
  const two = createMemo(() => props.photos.length === 2)
  const [mode, setMode] = createSignal<'slider' | 'side'>(untrack(() => (two() ? 'slider' : 'side')))
  const [pct, setPct] = createSignal(50)
  const [pos, setPos] = createSignal<Record<string, Pos>>({})
  const [w, setWidth] = createSignal(0)
  const [h, setHeight] = createSignal(0)
  const [sharing, setSharing] = createSignal(false)
  let stage: HTMLDivElement | undefined
  const urls: Urls = {}
  onSettled(() => {
    const el = stage
    if (!el) return
    const read = () => {
      setWidth(el.clientWidth)
      setHeight(el.clientHeight)
    }
    read()
    if (typeof ResizeObserver !== 'function') return
    const ro = new ResizeObserver(read)
    ro.observe(el)
    return () => ro.disconnect()
  })

  const slider = createMemo(() => two() && mode() === 'slider')
  const rows = createMemo(() => (slider() ? [1] : compareRows(props.photos.length)))
  const aspect = createMemo(() => cellAspect(props.photos.map((p) => p.m)))
  const size = createMemo(() => fitCells(rows(), aspect(), Math.max(0, w() - 24), Math.max(0, h() - 24)))
  const first = () => props.photos[0]
  const last = () => props.photos.at(-1)
  const span = createMemo(() => {
    const a = first()
    const b = last()
    const days = a && b ? daysApart(a.d, b.d) : 0
    return days > 0 ? (days === 1 ? `${days} day apart` : `${days} days apart`) : 'Same day'
  })

  const share = async (save = false) => {
    const a = first()
    const b = last()
    if (!a || !b || sharing()) return
    const photos = props.photos
    const positions = pos()
    const layout = {
      rows: rows(),
      aspect: aspect(),
      mode: slider() ? ('slider' as const) : ('side' as const),
      pct: pct(),
      caption: span(),
    }
    setSharing(true)
    try {
      const [{ renderCompare }, { shareImage, saveImage }] = await Promise.all([
        import('../lib/compare-image.ts'),
        import('../lib/share-image.ts'),
      ])
      const items = photos.flatMap((p) => {
        const url = urls[p.key]
        return url ? [{ url, label: fmtDate(p.d, true, true), pos: positions[p.key] }] : []
      })
      if (items.length < photos.length) {
        props.toast?.('Still loading the photos. Try again in a second.')
        return
      }
      const blob = await renderCompare({ items, ...layout })
      if (!blob) {
        props.toast?.('This device could not draw the picture.')
        return
      }
      await (save ? saveImage : shareImage)(blob, `opengym-progress-${a.d}-${b.d}.png`, 'Progress photos', props.toast)
    } finally {
      setSharing(false)
    }
  }

  return (
    <Show when={first() && last()}>
      <div class="mviewer" role="dialog" aria-modal="true" aria-label="Compare photos">
        <div class="mviewer-bar">
          <button type="button" class="iconbtn" aria-label="Close" onClick={() => props.close()}>
            <Icon name="xmark" />
          </button>
          <span class="mviewer-count">{span()}</span>
          <span {...sx('mviewer-acts', styles.mviewerActs)}>
            <button
              type="button"
              class="iconbtn"
              aria-label="Save image"
              disabled={sharing()}
              onClick={() => share(true)}
            >
              <Icon name="download" />
            </button>
            <button
              type="button"
              class="iconbtn"
              aria-label="Share as image"
              disabled={sharing()}
              onClick={() => share()}
            >
              <Icon name="share" />
            </button>
          </span>
        </div>
        <div {...sx('pcmp-stage', styles.pcmpStage)} dir="ltr" ref={(el) => (stage = el)} data-swipe-ignore>
          <Show when={size().w > 0}>
            <CompareStage
              photos={props.photos}
              rows={rows()}
              slider={slider()}
              size={size()}
              pos={pos()}
              setPos={setPos}
              pct={pct()}
              setPct={setPct}
              urls={urls}
            />
          </Show>
        </div>
        <div {...sx('pcmp-foot', componentStyles.pcmpFoot)}>
          <Show
            when={two()}
            fallback={
              <div class="small" style={{ opacity: 0.7, 'text-align': 'center' }}>
                Drag a photo to move what shows.
              </div>
            }
          >
            <Segmented
              value={mode()}
              onChange={(value) => setMode(value)}
              options={[
                { value: 'slider', label: 'Slider' },
                { value: 'side', label: 'Side by side' },
              ]}
            />
          </Show>
        </div>
      </div>
    </Show>
  )
}
