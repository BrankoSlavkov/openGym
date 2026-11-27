// The tour's spotlight while a stop is up (migration-plan.md, A6; was part of Run in Tour.tsx): it
// follows its element, the dimmed screen does not scroll, focus goes to the card, a tap on the
// element is a way on where the stop says so, and stops that wait for something look now and then.
// Each effect is keyed on `readyKey()`: the stop while its spotlight is up, else -1.
import { createEffect, untrack, type Accessor } from 'solid-js'
import { visiblePart, type Box, type Context, type Step } from '../../lib/tour.ts'
import { bandBox, findAnchor, viewBand, type Band, type Insets } from './tour-frame.ts'

export interface FollowRun {
  steps: readonly Step[]
  readyKey: Accessor<number>
  insets: Insets
  reduced: boolean
  anchor: () => Element | null
  setAnchor: (el: Element | null) => void
  cardEl: () => HTMLElement | undefined
  card: Accessor<{ w: number; h: number }>
  setCard: (size: { w: number; h: number }) => void
  setFrame: (rect: Box | null, band: Band, sheetTop: number | null) => void
  bump: () => void
  go: (dir: number) => void
  jump: (id: string | undefined) => void
  ctxNow: () => Context
}

export function createTourFollow(run: FollowRun): void {
  // The card's own size, for placing it next to the hole.
  const measure = () => {
    const el = run.cardEl()
    const c = untrack(run.card)
    if (el && (el.offsetWidth !== c.w || el.offsetHeight !== c.h) && el.offsetWidth)
      run.setCard({ w: el.offsetWidth, h: el.offsetHeight })
  }

  // The spotlight follows its element: a scroll (the page's or a sheet's), a keyboard, a turned
  // phone, a card that grows. Off screen, it is brought back once the scrolling stops.
  createEffect(run.readyKey, (n) => {
    const step = run.steps[n]
    if (!step) return
    let raf = 0,
      last = '',
      lastFix = 0,
      lastScroll = 0
    const onScroll = () => {
      lastScroll = Date.now()
    }
    document.addEventListener('scroll', onScroll, true)
    const tick = () => {
      let el = run.anchor()
      if (el && !el.isConnected) run.setAnchor((el = findAnchor(step.anchor))) // re-rendered under us
      else if (!el && step.anchor) run.setAnchor((el = findAnchor(step.anchor)))
      const view = viewBand(run.insets)
      const r = el ? el.getBoundingClientRect() : null
      const vis = r ? visiblePart(r, bandBox(view)) : null
      const now = Date.now()
      if (el && !vis && now - lastScroll > 350 && now - lastFix > 700) {
        lastFix = now
        el.scrollIntoView?.({ block: 'center', behavior: run.reduced ? 'auto' : 'smooth' })
      }
      const sh = step.free ? (document.querySelector('.sheet')?.getBoundingClientRect().top ?? null) : null
      const key = [vis?.top, vis?.left, vis?.width, vis?.height, view.vw, view.vh, view.top, view.bottom, sh]
        .map((v) => (v == null ? '-' : Math.round(v)))
        .join(',')
      if (key !== last) {
        last = key
        run.setFrame(vis ? { ...vis } : null, view, sh)
      }
      measure()
      raf = requestAnimationFrame(tick)
    }
    tick()
    // The card waits unseen while its element scrolls in (settling); then it shows anyway.
    const late = setTimeout(run.bump, 750)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(late)
      document.removeEventListener('scroll', onScroll, true)
    }
  })

  // The dimmed screen does not scroll: a drag or a wheel on it would carry the element away.
  createEffect(run.readyKey, (n) => {
    if (!run.steps[n] || run.steps[n]?.free) return
    const stop = (e: Event) => {
      const tgt = e.target
      if (!(tgt instanceof Element)) return
      const inCard = tgt.closest('.tour-card')
      if (inCard && inCard.scrollHeight > inCard.clientHeight + 1) return
      if (tgt.closest('.tour-block') || inCard) e.preventDefault()
    }
    document.addEventListener('touchmove', stop, { passive: false, capture: true })
    document.addEventListener('wheel', stop, { passive: false, capture: true })
    return () => {
      document.removeEventListener('touchmove', stop, { capture: true })
      document.removeEventListener('wheel', stop, { capture: true })
    }
  })

  // The card reads first: focus goes to it at every stop.
  createEffect(run.readyKey, (n) => {
    if (n >= 0) run.cardEl()?.focus({ preventScroll: true })
  })

  // Tapping the highlighted element is a way on where the stop says so (the set's tick): the
  // app does what the tap does first, and the tour follows. An intercepted one (Start) is the
  // tour's alone: the practice workout opens instead of a real one.
  createEffect(run.readyKey, (n) => {
    const step = run.steps[n]
    if (!step || !(step.tap || step.intercept)) return
    let tm: ReturnType<typeof setTimeout> | undefined
    const onClick = (e: MouseEvent) => {
      if (!run.anchor()?.contains(e.target instanceof Node ? e.target : null)) return
      if (step.intercept) {
        e.preventDefault()
        e.stopPropagation()
        run.go(1)
        return
      }
      tm = setTimeout(() => run.go(1), 350)
    }
    document.addEventListener('click', onClick, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      clearTimeout(tm)
    }
  })

  // Stops that wait for something (a sheet opened, an exercise added, a day picked) look now and
  // then; one that no longer makes sense (its sheet was closed) goes back to where it does.
  createEffect(run.readyKey, (n) => {
    const step = run.steps[n]
    if (!step || !(step.until || step.lost)) return
    let lostFor = 0
    const iv = setInterval(() => {
      const c = run.ctxNow()
      if (step.until?.(c)) {
        clearInterval(iv)
        run.go(1)
        return
      }
      if (step.lost?.(c)) {
        if (++lostFor >= 2) {
          clearInterval(iv)
          run.jump(step.back)
        }
      } else lostFor = 0
      run.bump()
    }, 120)
    return () => clearInterval(iv)
  })
}
