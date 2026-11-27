// The year or month stories' state (migration-plan.md, A6; was the body of Wrapped.tsx): the cards,
// which one is up, and the ways between them (buttons, arrow keys, a tap on either side, a swipe).
// Opening marks the year as seen for the Home card; focus moves in and the page stops scrolling.
import { createEffect, createMemo, createSignal, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { useWrappedUI } from '../../lib/wrapped-ui.ts'
import { yearStats, withYear, wrappedOf } from '../../lib/wrapped.ts'
import { wrappedCards } from '../../lib/wrapped-cards.ts'
import { monthStats, monthCards, monthLabel, monthExtras } from '../../lib/month-story.ts'
import { todayISO } from '../../lib/format.ts'
import { isRtl } from '../../lib/share-image.ts'
import { reducedMotion } from '../../lib/swipe-row-core.ts'

export function createWrapped() {
  const year = useWrappedUI.select((s) => s.year)
  // Your month (v1.4.5, lib/month-story.js): the same stories for one calendar month.
  const month = useWrappedUI.select((s) => s.month)
  const close = () => useWrappedUI.getState().close()
  const S = useStore.select((s) => s.S)
  // What the stories are made of: only these parts of the profile draw them anew.
  const parts = [
    useStore.select((s) => s.S.workouts),
    useStore.select((s) => s.S.bodyweight),
    useStore.select((s) => s.S.unit),
    useStore.select((s) => s.S.weekStart),
    useStore.select((s) => s.S.wrappedBody),
    useStore.select((s) => s.S.exUnit),
    useStore.select((s) => s.S.activities),
  ]
  const data = createMemo(() => {
    const y = year(),
      m = month()
    for (const p of parts) p()
    const st0 = untrack(S)
    if (m) {
      const st = monthStats(st0, m, todayISO())
      return { st, cards: monthCards(st, st0, monthExtras(st0, m)) }
    }
    const st = y ? yearStats(st0, y) : null
    return { st, cards: wrappedCards(st, st0) }
  })
  const open = () => month() || year()
  const label = () => (month() ? monthLabel(month() ?? '') : String(year()))
  const [i, setI] = createSignal(0, { ownedWrite: true })
  const [dir, setDir] = createSignal(1, { ownedWrite: true })
  const still = reducedMotion()
  // A sheet on top pauses the drifting glow, or the picture took seconds to draw (#1103).
  const covered = useUI.select((s) => s.sheets.length > 0)
  const rtl = isRtl()
  let stage: HTMLDivElement | undefined
  const cards = () => data().cards
  const idx = createMemo(() => Math.min(i(), Math.max(0, cards().length - 1)))
  const card = () => cards()[idx()]

  // Opened once is enough for the Home card to go (lib/wrapped.js homeCardYear).
  const seenYear = createMemo(() => (year() && data().st && !month() ? year() : null))
  createEffect(seenYear, (y) => {
    if (!y || wrappedOf(useStore.getState().S).opened.includes(y)) return
    useStore.getState().update((s) => {
      s.wrapped = withYear(s, 'opened', y)
    })
  })
  createEffect(
    () => `${year()}|${month()}`,
    () => {
      setI(0)
    },
  )
  // Focus moves in, the page under it stops scrolling, and focus goes back where it was after.
  const isOpen = createMemo(() => !!open())
  createEffect(isOpen, (on) => {
    if (!on) return
    const focused = document.activeElement
    const back = focused instanceof HTMLElement ? focused : null
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = prev
      try {
        back?.focus?.()
      } catch {
        /* gone */
      }
    }
  })
  createEffect(
    () => `${open()}|${idx()}`,
    () => stage?.focus?.({ preventScroll: true }),
  )

  const go = (d: number) => {
    setDir(d)
    const n = cards().length
    setI((v) => Math.min(n - 1, Math.max(0, Math.min(v, n - 1) + d)))
  }
  const next = () => {
    if (idx() >= cards().length - 1) return
    go(1)
  }
  const prev = () => go(-1)
  createEffect(isOpen, (on) => {
    if (!on) return
    const onKey = (e: KeyboardEvent) => {
      if (useUI.getState().sheets.length > 0) return
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'ArrowRight') {
        e.preventDefault()
        if (rtl) prev()
        else next()
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault()
        if (rtl) next()
        else prev()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // A tap on the far side goes back, anywhere else forward; a swipe goes the way it was swiped.
  let touch: { x: number; y: number } | null = null
  const onDown = (e: PointerEvent) => {
    touch = { x: e.clientX, y: e.clientY }
  }
  const onUp = (e: PointerEvent) => {
    const s = touch
    touch = null
    if (!s || (e.target instanceof Element && e.target.closest('button'))) return
    const dx = e.clientX - s.x,
      dy = e.clientY - s.y
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0 !== rtl) next()
      else prev()
      return
    }
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return
    const box = stage?.getBoundingClientRect()
    if (!box) return
    const atStart = rtl ? e.clientX > box.right - box.width / 3 : e.clientX < box.left + box.width / 3
    if (atStart) prev()
    else next()
  }
  const hideBody = () =>
    useStore.getState().update((s) => {
      s.wrappedBody = false
    })

  return {
    year,
    month,
    S,
    data,
    open,
    label,
    dir,
    still,
    covered,
    rtl,
    cards,
    idx,
    card,
    close,
    next,
    prev,
    onDown,
    onUp,
    hideBody,
    setStage: (el: HTMLDivElement) => {
      stage = el
    },
  }
}
