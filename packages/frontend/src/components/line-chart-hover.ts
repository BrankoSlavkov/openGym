// The line chart's hover, shared by LineChart.tsx (React) and LineChart.solid.tsx (Solid)
// (migration-plan.md, D5a): the point under the pointer, and the tooltip's place and words.
import { fmtDate, fmtNum } from '../lib/format.ts'
import { W, type ChartModel, type HoverPoint } from './line-chart-core.ts'

/** The hover point nearest to `clientX` over an svg laid out at `rect`. */
export function nearestPoint(
  pts: HoverPoint[],
  clientX: number,
  rect: { left: number; width: number },
): HoverPoint | null {
  const w = rect.width || W
  const vx = ((clientX - rect.left) / w) * W
  let best = pts[0]
  if (!best) return null
  for (const p of pts) if (Math.abs(p.x - vx) < Math.abs(best.x - vx)) best = p
  return best
}

/** The x of a mouse or touch event, or undefined (a touch with no finger left). */
export function eventClientX(
  e: MouseEvent | TouchEvent | { touches?: ArrayLike<{ clientX: number }>; clientX?: number },
) {
  const c = 'touches' in e && e.touches ? e.touches[0] : (e as { clientX?: number })
  return c?.clientX
}

// The tooltip is placed after layout, from its measured size, because the chart lives in an
// overflow-clipped box: a fixed half-width offset hangs the label off the edge on the first and last
// point, and the clip then eats it. Writing straight to the node's style keeps this off the render
// path — hover fires on every mouse move.
export function placeTip(tip: HTMLElement, wrap: HTMLElement, hover: HoverPoint, h: number) {
  const cw = wrap.clientWidth,
    ch = wrap.clientHeight
  const tw = tip.offsetWidth,
    th = tip.offsetHeight
  const M = 4 // breathing room against the clip
  const cx = (hover.x / W) * cw,
    cy = (hover.y / h) * ch
  tip.style.left = Math.max(M, Math.min(cw - tw - M, cx - tw / 2)) + 'px'
  // Parked at the top, but dropped below the point when the point sits high
  // enough that the label would cover the very value it is reporting.
  tip.style.top = (cy < th + 14 ? Math.min(ch - th - M, cy + 14) : M) + 'px'
}

/** The tooltip's words: the date, the value with its unit (not in series mode), the note. */
export function tipText(hover: HoverPoint, m: ChartModel, unit = '') {
  const date = fmtDate(hover.iso, true, m.showYear)
  const note = hover.note ? ' · ' + hover.note : ''
  if (m.series) return date + note
  return date + ' · ' + fmtNum(hover.v) + (unit ? ' ' + unit : '') + note
}
