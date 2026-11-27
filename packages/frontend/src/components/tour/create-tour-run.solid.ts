// A run of the tour or a tutorial (migration-plan.md, A6; was Run in Tour.tsx): which stop it is
// at, the moves between stops, and each stop's arrival: the right copy of the data, the right
// screen, then the element. The spotlight's following is create-tour-follow.solid.ts.
import { createEffect, createMemo, createSignal, onCleanup, onSettled, untrack } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { nav } from '../../lib/nav.ts'
import { appLocationStore } from '../../router/location-store.ts'
import { useAppLocation } from '../../router/solid-location.solid.ts'
import {
  tourSteps,
  stepFrom,
  indexOfStep,
  noteStep,
  markTourDone,
  markTutorialDone,
  closeTour,
  visiblePart,
  routeOf,
  reached,
  passOver,
  type Box,
  type Context,
  type Flow,
  type Step,
} from '../../lib/tour.ts'
import { anchorWait, bandBox, findAnchor, reducedMotion, safeInsets, viewBand, type Band } from './tour-frame.ts'
import { commitPlan, leaveSandbox, profileOf, sandboxFor } from './tour-sandbox.ts'
import { createTourFollow } from './create-tour-follow.solid.ts'
import { createCardKeys } from './create-card-keys.solid.ts'

export type TourRun = ReturnType<typeof createTourRun>

const owned = { ownedWrite: true }

export function createTourRun(at: string | null, flow: Flow) {
  const loc = useAppLocation()
  // Where the app is right now: the store, not the signal, so a stop sees a navigation at once.
  const path = () => appLocationStore().getSnapshot().location.pathname
  const steps: Step[] = untrack(() => tourSteps(profileOf(useStore.getState().S), flow))
  const tutorial = flow !== 'tour'
  const [i, setI] = createSignal(indexOfStep(steps, at), owned)
  const [rect, setRect] = createSignal<Box | null>(null, owned)
  // The stop the spotlight is ready for: a stale true from the stop before never counts.
  const [readyAt, setReadyAt] = createSignal(-1, owned)
  const [card, setCard] = createSignal({ w: 320, h: 180 }, owned)
  const [band, setBand] = createSignal<Band | null>(null, owned)
  const [sheetTop, setSheetTop] = createSignal<number | null>(null, owned)
  // Time-based looks (the card waiting unseen, a stop's rule) are read again on each tick.
  const [tick, setTick] = createSignal(0, owned)
  // The element of the stop, once found, as a signal for what reads its name.
  const [anchorEl, setAnchorEl] = createSignal<Element | null>(null, { ...owned, equals: false })
  const step = createMemo(() => {
    const s = steps[i()]
    if (!s) throw new Error(`Tour: no stop ${i()} in ${flow}`)
    return s
  })
  const ready = () => readyAt() === i()
  // The stop while its spotlight is up, else -1: what the following effects are keyed on.
  const readyKey = createMemo(() => (ready() ? i() : -1))
  let cardEl: HTMLElement | undefined
  let anchor: Element | null = null
  let dir = 1
  let made: string | null = null
  let entry: { customEx?: number } = {}
  let shownAt = 0
  const insets = safeInsets()
  const reduced = reducedMotion()

  const setAnchor = (el: Element | null) => {
    anchor = el
    setAnchorEl(el)
  }
  // What the stops' rules read (lib/tour.js until / lost / skip).
  const ctxNow = (): Context => ({
    S: useStore.getState().S,
    path: path(),
    sheets: useUI.getState().sheets.length,
    made,
    entry,
    has: (name: string) => !!findAnchor(name),
  })

  const finish = (completed = false) => {
    if (!tutorial) markTourDone()
    else if (completed) markTutorialDone(flow)
    leaveSandbox()
    if (useUI.getState().sheets.length) useUI.getState().closeAll()
    closeTour()
    const here = path()
    // A screen that was only there in a copy (the practice workout, the routine not saved) is not
    // left on screen without its data.
    const gone = here.startsWith('/plan/r/') && !useStore.getState().S.routines.some((r) => '/plan/r/' + r.id === here)
    if (here === '/workout' || (!tutorial && completed)) nav('/home', { replace: true })
    else if (gone) nav('/plan', { replace: true })
  }
  const go = (d: number) => {
    dir = d
    const j = stepFrom(steps, untrack(i), d)
    if (j < 0) {
      if (d > 0) finish(true)
      return
    }
    setI(j)
  }
  const jump = (id: string | undefined) => {
    const j = steps.findIndex((s) => s.id === id)
    if (j >= 0) {
      dir = -1
      setI(j)
    }
  }

  // Each stop: the right copy of the data, the right screen, then the element.
  createEffect(i, (n) => {
    const s = steps[n]
    if (!s) return
    let gone = false,
      tm: ReturnType<typeof setTimeout> | undefined
    setReadyAt(-1)
    setRect(null)
    setAnchor(null)
    if (!tutorial) noteStep(s.id)
    sandboxFor(s.sandbox)
    if (!s.sheet && useUI.getState().sheets.length) useUI.getState().closeAll()
    entry = { customEx: (useStore.getState().S.customEx || []).length }
    const route = routeOf(s, { made })
    if (route && path() !== route) nav(route, { replace: true })
    // A way to a screen that is already on has nothing to show, nor a stop whose own rule says so.
    if (!s.skip && s.go && reached(s, route || path())) {
      go(dir)
      return
    }
    if (s.skip && (!route || route === path()) && passOver(s, ctxNow())) {
      go(dir)
      return
    }
    const started = Date.now()
    const look = () => {
      if (gone) return
      // The screen first (a navigation can land a frame or two later): an element of the same
      // name on the screen being left is not the one this stop means.
      if (route && path() !== route && Date.now() - started < anchorWait()) {
        tm = setTimeout(look, 30)
        return
      }
      const el = findAnchor(s.anchor)
      if (!el && s.anchor && Date.now() - started < anchorWait()) {
        tm = setTimeout(look, 60)
        return
      }
      if (s.skip && passOver(s, ctxNow())) {
        go(dir)
        return
      }
      // Not there after all: an optional stop is passed over, any other one speaks from the middle.
      if (!el && s.anchor && s.optional) {
        go(dir)
        return
      }
      setAnchor(el)
      if (el && !visiblePart(el.getBoundingClientRect(), bandBox(viewBand(insets)), 40))
        el.scrollIntoView?.({ block: 'center', behavior: reduced ? 'auto' : 'smooth' })
      shownAt = Date.now()
      setReadyAt(n)
    }
    look()
    return () => {
      gone = true
      clearTimeout(tm)
    }
  })

  // A way to another screen: on once the user got there (the tab, the gear, the back button).
  const arrived = createMemo(() => (ready() && step().go && reached(step(), loc().pathname) ? i() : -1))
  createEffect(arrived, (n) => {
    if (n < 0) return
    if (steps[n]?.id === 'p-new') made = path().split('/').pop() ?? null
    go(1)
  })

  // The browser's back to another screen closes the tour; so does leaving it mounted (an error, a
  // sign-out). A back that only spent a sheet's history entry (components/Modals.solid.tsx: every
  // sheet pushes one, and closing it goes back over it) leaves the address as it was and the tour open.
  let here = ''
  createEffect(
    () => loc().pathname,
    () => {
      here = window.location.pathname + window.location.hash
    },
  )
  onSettled(() => {
    const onPop = () => {
      if (window.location.pathname + window.location.hash === here) return
      if (!tutorial) markTourDone()
      leaveSandbox()
      closeTour()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  })
  onCleanup(leaveSandbox)

  const run = {
    steps,
    flow,
    tutorial,
    i,
    step,
    ready,
    readyKey,
    rect,
    band,
    sheetTop,
    card,
    tick,
    anchorEl,
    insets,
    reduced,
    go,
    jump,
    finish,
    ctxNow,
    path,
    anchor: () => anchor,
    setAnchor,
    shownAt: () => shownAt,
    cardEl: () => cardEl,
    setCardEl: (el: HTMLElement) => {
      cardEl = el
    },
    setFrame: (r: Box | null, b: Band, sh: number | null) => {
      setRect(r)
      setBand(b)
      setSheetTop(sh)
    },
    setCard,
    bump: () => setTick((n) => n + 1),
    /** "Show me": the tap a way-to-a-screen stop waits for, done for the user. */
    showMe: () => {
      const s = step()
      if (s.intercept) {
        go(1)
        return
      }
      const el = anchor || findAnchor(s.anchor)
      if (el instanceof HTMLElement) el.click()
      else if (typeof s.go === 'string') nav(s.go, { replace: true })
    },
    save: () => {
      if (commitPlan(made)) go(1)
    },
    made: () => made,
  }
  createTourFollow(run)
  createCardKeys(
    () => cardEl,
    () => finish(false),
    () => {
      const s = untrack(step)
      return !(s.open || s.free || s.go)
    },
  )
  return run
}
