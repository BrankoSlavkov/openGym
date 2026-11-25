/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The page behind a sheet is pinned (body fixed, shifted by the scroll position) and put back where
// it was when the sheet goes, in the same store update, so there is no frame at scroll 0
// (modals/scroll-restore.ts). The hand-over to scrolls of the page's own: Modals.handover.solid.test.tsx.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Modals, { afterScrollRestore, scrollRestorePending } from './Modals.solid.tsx'
import { interactAsync } from '../test-mount.ts'
import { useUI } from '../store/useUI.ts'
import {
  holdFrames,
  mountHost,
  scrollY,
  setSheets,
  sheet,
  unmountHost,
  viewport,
  type Mounted,
} from './modals/modals.test-util.ts'

let m: Mounted | null = null

beforeEach(async () => {
  m = await mountHost((root) => root.render(() => <Modals />))
})
afterEach(async () => {
  await unmountHost(m)
  m = null
})

const scrollTo = () => m!.scrollTo

describe('Modals scroll restoration', () => {
  it('uses the body offset corrected by a workout layout change', async () => {
    await setSheets([sheet('layout')])
    document.body.style.top = '-240px'
    await setSheets([])
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 240)
  })

  it('does not undo a newer workout scroll anchor with its delayed keyboard restore', async () => {
    vi.useFakeTimers()
    holdFrames() // only the late restore is under test
    viewport(460) // the keyboard is up, so the late restore is armed
    await setSheets([sheet('layout')])
    document.body.style.top = '-800px'
    await setSheets([])
    scrollTo().mockClear()
    window.dispatchEvent(new Event('workout-scroll-anchor'))
    await interactAsync(async () => {
      vi.advanceTimersByTime(350)
    })
    expect(scrollTo()).not.toHaveBeenCalled()
  })
})

describe('Modals scroll restore on close', () => {
  // The second, delayed restore exists for one reason, iOS scrolling the page again while the
  // keyboard dismisses, so it must only be armed when the keyboard is actually up (QA C1).
  async function openAndClose() {
    scrollY(320)
    await setSheets([sheet('menu')])
    expect(document.body.style.position).toBe('fixed')
    scrollTo().mockClear()
    await setSheets([])
  }

  it('restores the position once and leaves a scroll the page made afterwards alone', async () => {
    vi.useFakeTimers()
    holdFrames()
    viewport(800)
    await openAndClose()
    expect(scrollTo()).toHaveBeenCalledTimes(1)
    expect(scrollTo()).toHaveBeenCalledWith(0, 320)
    await interactAsync(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(scrollTo()).toHaveBeenCalledTimes(1)
  })

  it('restores again after the keyboard dismiss animation when the sheet closed with the keyboard up', async () => {
    vi.useFakeTimers()
    holdFrames()
    viewport(460)
    await openAndClose()
    expect(scrollTo()).toHaveBeenCalledTimes(1)
    await interactAsync(async () => {
      vi.advanceTimersByTime(400)
    })
    expect(scrollTo()).toHaveBeenCalledTimes(2)
    expect(scrollTo()).toHaveBeenLastCalledWith(0, 320)
  })
})

describe('pinning the page behind a sheet', () => {
  it('pins on open with the scroll position folded in, and restores it on close, three times over', async () => {
    vi.useFakeTimers()
    // the sheet closes with the keyboard still up, so the 350 ms restore is armed too (QA C1)
    viewport(460)
    scrollY(343)
    const rafs = holdFrames()
    await setSheets([sheet('a')])
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-343px')
    expect(scrollTo()).not.toHaveBeenCalled()
    await setSheets([])
    expect(document.body.style.position).toBe('')
    expect(scrollTo()).toHaveBeenCalledTimes(1) // at once, in the same update
    expect(scrollTo()).toHaveBeenCalledWith(0, 343)
    rafs.forEach((fn) => fn(0))
    expect(scrollTo()).toHaveBeenCalledTimes(2) // again on the next frame (iOS scrolls asynchronously)
    vi.advanceTimersByTime(400)
    expect(scrollTo()).toHaveBeenCalledTimes(3) // and after the keyboard's dismiss animation
  })

  it('pins and un-pins inside the store update itself, before any flush', () => {
    scrollY(120)
    useUI.setState({ sheets: [sheet('sync')] })
    expect(document.body.style.position).toBe('fixed')
    expect(document.body.style.top).toBe('-120px')
    useUI.setState({ sheets: [] })
    expect(document.body.style.position).toBe('')
    expect(scrollTo()).toHaveBeenCalledWith(0, 120)
    expect(scrollRestorePending()).toBe(true)
  })

  it('blurs a text field on the page behind when a sheet opens', async () => {
    const field = document.getElementById('field') as HTMLInputElement
    field.focus()
    expect(document.activeElement).toBe(field)
    await setSheets([sheet('menu')])
    expect(document.activeElement).not.toBe(field)
  })
})

// The scroll-restore window says "the page is being put back, wait your turn". It belongs to the
// close path alone: a sheet opening (or the host mounting with one already open) must not arm it,
// or anything waiting on it (the superset card's scroll) sits out 350 ms for nothing.
describe('the restore window', () => {
  it('is not armed by a sheet opening, and still is by one closing', async () => {
    vi.useFakeTimers()
    vi.advanceTimersByTime(1000) // whatever ran earlier is long done
    holdFrames()
    await setSheets([sheet('opening')])
    expect(document.body.style.position).toBe('fixed') // the page is pinned, not restoring
    expect(scrollRestorePending()).toBe(false)

    const onOpen = vi.fn()
    afterScrollRestore(onOpen)
    expect(onOpen).toHaveBeenCalledTimes(1) // so a scroll of its own runs now

    await setSheets([])
    expect(scrollRestorePending()).toBe(true)
    const onClose = vi.fn()
    afterScrollRestore(onClose)
    expect(onClose).not.toHaveBeenCalled() // and a real close still holds it
    vi.advanceTimersByTime(400)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(scrollRestorePending()).toBe(false)
  })

  it('pins on mount when a sheet is already open, without arming the window', async () => {
    vi.useFakeTimers()
    vi.advanceTimersByTime(1000)
    await interactAsync(async () => {
      m!.root.unmount()
    })
    useUI.setState({ sheets: [sheet('already-open')] })
    document.body.removeAttribute('style')
    await interactAsync(async () => {
      m!.root.render(() => <Modals />)
    })
    expect(document.body.style.position).toBe('fixed')
    expect(scrollRestorePending()).toBe(false)
  })
})
