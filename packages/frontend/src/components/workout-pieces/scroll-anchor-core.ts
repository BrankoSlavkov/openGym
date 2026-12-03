// Holding the workout list still while finished tiles fold (#642), for the React
// (WorkoutScrollAnchor.tsx) and Solid (WorkoutScrollAnchor.solid.tsx) anchors alike
// (migration-plan.md, E1). `takeAnchor` measures the old DOM just before the collapse lands, and
// `restoreAnchor` puts the page back just after, including while the Layout sheet locks the body.

export type AnchorSnapshot = { anchor: HTMLElement; top: number; fold?: boolean } | null

/** Before `collapsed` goes from `prev` to `next`: the tile to hold and where it is now. */
export function takeAnchor(root: HTMLElement | null | undefined, prev: string, next: string): AnchorSnapshot {
  if (prev === next || !root) return null
  const top = Math.max(0, root.querySelector('.whdr')?.getBoundingClientRect().bottom || 0)
  const collapsing = new Set(next.split(',').filter((k) => !prev.split(',').includes(k)))
  const visible = [...root.querySelectorAll<HTMLElement>('.wl-unit')].filter((el) => {
    const rect = el.getBoundingClientRect()
    return rect.bottom > top && rect.top < window.innerHeight
  })
  // A finished tile that folds on screen keeps its top (or lands just under the header when
  // it started above it), so its summary stays in view and everything after it moves up
  // (#642). Otherwise the first surviving tile holds still; a collapsed summary works too.
  const folding = visible.find((el) => collapsing.has(el.dataset.unitKey ?? ''))
  if (folding) return { anchor: folding, top: Math.max(top, folding.getBoundingClientRect().top), fold: true }
  const anchor = visible.find((el) => !collapsing.has(el.dataset.unitKey ?? '')) || visible[0]
  return anchor ? { anchor, top: anchor.getBoundingClientRect().top } : null
}

/** After the collapse: scroll (or move the locked body) so the held tile is where it was. */
export function restoreAnchor(root: HTMLElement | null | undefined, snapshot: AnchorSnapshot) {
  if (!snapshot || !root) return
  if (!snapshot.anchor.isConnected) {
    root.style.paddingBottom = ''
    return
  }
  const body = document.body
  const locked = body.style.position === 'fixed'
  const delta = snapshot.anchor.getBoundingClientRect().top - snapshot.top
  const y = locked ? -(parseFloat(body.style.top) || 0) : window.scrollY
  let target = Math.max(0, y + delta)
  // At the page start we cannot scroll to a negative offset: the page simply starts at the
  // top. No spacer before the next tile, that read as a blank gap (#642).
  // Collapsing near the page end can clamp scrollY before we restore it. Keep only the
  // trailing space needed to hold this viewport; a later expansion can reclaim it.
  const oldSpace = parseFloat(root.style.paddingBottom) || 0
  const height = Math.max(body.scrollHeight, document.documentElement.scrollHeight) - oldSpace
  let space = Math.max(0, target + window.innerHeight - height)
  // A folding tile near the page end is the exception: holding its top would need a blank
  // strip under it (Discord, after #642). The page settles at its end instead, and the
  // summary, being the last of what is left, slides down but stays in view.
  if (snapshot.fold && space) {
    target = Math.max(0, height - window.innerHeight)
    space = 0
  }
  root.style.paddingBottom = space ? `${space}px` : ''
  if (locked) body.style.top = `${-target}px`
  else if (delta || oldSpace !== space || target !== y) {
    // Cancel a sheet's delayed keyboard correction before it can undo this newer anchor.
    window.dispatchEvent(new Event('workout-scroll-anchor'))
    window.scrollTo({ top: target, left: window.scrollX, behavior: 'instant' })
  }
}
