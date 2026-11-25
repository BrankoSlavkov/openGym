const MARGIN = 16

export function visibleBottom(win: Window | null = typeof window !== 'undefined' ? window : null): number {
  if (!win) return 0
  const vv = win.visualViewport
  const visual = vv ? (vv.offsetTop || 0) + (vv.height || win.innerHeight) : win.innerHeight
  return visual
}

function scrollsVertically(el: Element | null, win: Window): boolean {
  if (!el || el.nodeType !== 1) return false
  if (el.classList?.contains('sheet')) return true
  const oy = win.getComputedStyle?.(el)?.overflowY
  return (oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight
}

/* Scroll the nearest scrollable ancestor (the sheet, most often; the page otherwise) just
   enough that `el` sits above the keyboard. Only that one scroller moves: scrollIntoView would
   walk every ancestor and, with the layout viewport still full height, think the field visible.
   Returns the distance scrolled, 0 when the field was already clear. */
export function revealAboveKeyboard(
  el?: Element | null | undefined,
  win: Window | null = typeof window !== 'undefined' ? window : null,
): number {
  if (!el || !win || typeof el.getBoundingClientRect !== 'function') return 0
  const doc = win.document
  let scroller = el.parentElement
  while (scroller && scroller !== doc.body && scroller !== doc.documentElement && !scrollsVertically(scroller, win)) {
    scroller = scroller.parentElement
  }
  const page = !scroller || scroller === doc.body || scroller === doc.documentElement
  const r = el.getBoundingClientRect()
  let bottom = visibleBottom(win) - MARGIN
  let top = MARGIN
  if (!page && scroller) {
    const s = scroller.getBoundingClientRect()
    bottom = Math.min(bottom, s.bottom - MARGIN)
    top = Math.max(top, s.top + MARGIN)
  }
  let delta = 0
  if (r.bottom > bottom) delta = r.bottom - bottom
  // A tall field (a textarea) keeps its top on screen rather than its foot.
  if (r.top - delta < top) delta = r.top - top
  if (!delta) return 0
  if (page) {
    const se = doc.scrollingElement || doc.documentElement
    const before = se.scrollTop
    win.scrollTo?.(0, before + delta)
    return (se.scrollTop || 0) - before || delta
  }
  if (!scroller) return 0
  const before = scroller.scrollTop || 0
  scroller.scrollTop = before + delta
  return (scroller.scrollTop || 0) - before
}
