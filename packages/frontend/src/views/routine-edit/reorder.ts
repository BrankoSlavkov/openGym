// The routine list's drag to reorder, the parts without React: moving a superset unit in the
// list, measuring the units on screen, and how fast the list scrolls near its edge.
import { supersetUnits, cleanupSg } from '../../lib/history.ts'
import type { RoutineSlot } from '../../lib/domain-types.ts'

/** One superset unit's place on screen (unitGeometry). */
export interface UnitBox {
  unit: number[]
  position: number
  top: number
  bottom: number
  center: number
}
/** A press on a row, and once lifted, the drag it became. */
export interface ReorderGesture {
  pointerId: number
  sourceIndex: number
  downTarget: Element
  startX: number
  startY: number
  lastX: number
  lastY: number
  routineIdentity: unknown
  listIdentity: readonly RoutineSlot[]
  snapshot: string
  active: boolean
  timer: number | null
  // Set when the long press lifts the row (lift):
  sourcePosition?: number
  sourceUnit?: number[]
  sourceTop?: number
  sourceBottom?: number
  grabOffset?: number
  targetSlot?: number
  scrollHost?: HTMLElement | Window
  captureTarget?: Element
}
/** The lifted unit while it is dragged: its first and last row, the offset, and the drop line. */
export interface DragView {
  first: number | undefined
  last: number | undefined
  deltaY: number
  indicatorTop: number
}

/** A gesture whose row the long press has lifted: every drag field set. */
export type Lifted = ReorderGesture &
  Required<Pick<ReorderGesture, 'sourcePosition' | 'sourceUnit' | 'sourceTop' | 'sourceBottom' | 'grabOffset'>>
export const isLifted = (g: ReorderGesture): g is Lifted =>
  g.sourcePosition != null &&
  g.sourceUnit != null &&
  g.sourceTop != null &&
  g.sourceBottom != null &&
  g.grabOffset != null

export const ROUTINE_LONG_PRESS_MS = 380
export const ROUTINE_DRAG_SLOP = 8

export const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))

// Slots are defined after removing the source unit, so a grouped run can never be split.
export function reorderRoutineUnit(exercises: RoutineSlot[], sourceIndex: number, targetSlot: number) {
  if (!Array.isArray(exercises) || !exercises.length) return false
  const units = supersetUnits(exercises)
  const sourcePosition = units.findIndex((unit) => unit.includes(sourceIndex))
  if (sourcePosition < 0) return false
  const remaining = units.filter((_, position) => position !== sourcePosition)
  const slot = clamp(Number.isFinite(targetSlot) ? Math.trunc(targetSlot) : sourcePosition, 0, remaining.length)
  if (slot === sourcePosition) return false
  const source = units[sourcePosition]
  if (!source || source[0] == null) return false
  const moved = exercises.splice(source[0], source.length)
  const insertAt = remaining.slice(0, slot).reduce((count, unit) => count + unit.length, 0)
  exercises.splice(insertAt, 0, ...moved)
  cleanupSg(exercises)
  return true
}

export function unitGeometry(list: HTMLElement, exercises: readonly RoutineSlot[]): UnitBox[] | null {
  const rows = new Map(
    [...list.querySelectorAll<HTMLElement>('[data-routine-row]')].map((row) => [Number(row.dataset.exIndex), row]),
  )
  const units = supersetUnits(exercises)
  const geometry: UnitBox[] = []
  for (const [position, unit] of units.entries()) {
    const rects = unit.flatMap((index) => rows.get(index)?.getBoundingClientRect() ?? [])
    if (rects.length !== unit.length) return null
    const top = Math.min(...rects.map((rect) => rect.top))
    const bottom = Math.max(...rects.map((rect) => rect.bottom))
    geometry.push({ unit, position, top, bottom, center: top + (bottom - top) / 2 })
  }
  return geometry
}

export function scrollHostFor(node: HTMLElement): HTMLElement | Window {
  for (let parent = node.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    const overflowY = window.getComputedStyle(parent).overflowY
    if (/(auto|scroll)/.test(overflowY) && parent.scrollHeight > parent.clientHeight) return parent
  }
  return window
}

export function autoScrollStep(host: HTMLElement | Window, clientY: number) {
  const edge = 64
  const maxStep = 14
  let top, bottom, scrollTop, maxScroll
  if (!(host instanceof HTMLElement)) {
    const root = document.scrollingElement || document.documentElement
    top = window.visualViewport?.offsetTop || 0
    bottom = top + (window.visualViewport?.height || window.innerHeight || root.clientHeight)
    scrollTop = window.scrollY || root.scrollTop || 0
    maxScroll = Math.max(root.scrollHeight, document.body?.scrollHeight || 0) - (bottom - top)
  } else {
    const rect = host.getBoundingClientRect()
    top = rect.top
    bottom = rect.bottom
    scrollTop = host.scrollTop
    maxScroll = host.scrollHeight - host.clientHeight
  }
  if (clientY < top + edge && scrollTop > 0) return -Math.ceil(maxStep * clamp((top + edge - clientY) / edge, 0, 1))
  if (clientY > bottom - edge && scrollTop < maxScroll)
    return Math.ceil(maxStep * clamp((clientY - bottom + edge) / edge, 0, 1))
  return 0
}
