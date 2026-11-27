// The tour's frame (migration-plan.md, A6; moved from components/Tour.tsx): which element a stop
// points at, the band of the screen a spotlight can be in, and the hole cut out around it.
import type { Box } from '../../lib/tour.ts'

// How long a stop waits for its element to appear (a screen still loading its chunk). Tests shorten it.
let wait = 2000
export const anchorWait = () => wait
export const _setAnchorWait = (ms: number) => {
  wait = ms
}

export const reducedMotion = () => !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches

/** The element a stop points at: the first one on screen, not one in the page an edge swipe back
    shows underneath or a card preview (both inert). */
export function findAnchor(name: string | null | undefined): Element | null {
  if (!name) return null
  for (const el of document.querySelectorAll(`[data-tour="${name}"]`)) {
    if (el.closest('[inert]') || el.closest('.page.under') || el.closest('[hidden]')) continue
    return el
  }
  return null
}

// What a screen reader hears the spotlight is on: the element's own name, kept short.
export const nameOf = (el: Element | null) => {
  if (!el) return ''
  const own =
    el.getAttribute('aria-label') ||
    el.querySelector('[aria-label]')?.getAttribute('aria-label') ||
    el.textContent ||
    el.getAttribute('placeholder') ||
    ''
  const s = own.replace(/\s+/g, ' ').trim()
  return s.length > 60 ? s.slice(0, 57) + '…' : s
}

// The insets the phone keeps for itself (index.css --sat/--sab), read once through a probe.
export function safeInsets() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;padding-top:var(--sat,0px);padding-bottom:var(--sab,0px)'
  document.body.appendChild(probe)
  const cs = getComputedStyle(probe)
  const out = { top: parseFloat(cs.paddingTop) || 0, bottom: parseFloat(cs.paddingBottom) || 0 }
  probe.remove()
  return out
}

// The band of the screen a spotlight can be in: between the safe-area insets, above the keyboard
// (the visual viewport shrinks for it), in the layout viewport's coordinates.
export type Insets = { top: number; bottom: number }
export type Band = { vw: number; vh: number; top: number; bottom: number }

export function viewBand(insets: Insets): Band {
  const vw = window.innerWidth,
    ih = window.innerHeight
  const vvp = window.visualViewport
  const vv = vvp && vvp.height > 0 ? vvp : null
  const vTop = vv ? vv.offsetTop || 0 : 0
  const vH = vv ? vv.height : ih
  const keyboard = vv && ih - vH > 120
  return { vw, vh: Math.min(ih, vTop + vH), top: Math.max(insets.top, vTop), bottom: keyboard ? 0 : insets.bottom }
}

// The band as visiblePart reads it: its top and bottom edges.
export const bandBox = (b: Band) => ({ top: b.top, bottom: b.vh - b.bottom, vw: b.vw })

/** The spotlight's hole: the element's visible box and a little room, kept inside the band. */
export function holeOf(rect: Box | null, view: Band, pad = 6): Box | null {
  if (!rect) return null
  const top = Math.max(view.top - 2, rect.top - pad),
    left = Math.max(0, rect.left - pad)
  const bottom = Math.min(view.vh - view.bottom + 2, rect.top + rect.height + pad),
    right = Math.min(view.vw, rect.left + rect.width + pad)
  return { top, left, width: right - left, height: bottom - top }
}
