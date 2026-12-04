/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Rating a set closes the effort picker AND ticks it in one tap, so the superset card's own "bring
// the partner's row into view" is asked for in the same update as the restore, and the re-assert
// overwrote it a few ms later, every time. Anything scrolling for its own reasons waits for the
// restores (afterScrollRestore, modals/scroll-restore.ts), and then has the last word.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Modals, { afterScrollRestore, scrollRestorePending } from './Modals.solid.tsx'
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
  vi.useFakeTimers()
  m = await mountHost((root) => root.render(() => <Modals />))
  scrollY(974)
})
afterEach(async () => {
  await unmountHost(m)
  m = null
})

/** Records every scrollTo, so the order against the hand-over can be checked. */
function record(): string[] {
  const order: string[] = []
  m!.scrollTo.mockImplementation(() => order.push('scrollTo'))
  return order
}

describe('handing the page over after a sheet closes', () => {
  it('hands a scroll of its own over the moment the restores are done, and not a frame before', async () => {
    viewport(800) // no keyboard: a menu sheet
    const rafs = holdFrames()
    await setSheets([sheet('effort-picker')])
    await setSheets([]) // the pick closes it and ticks the set
    expect(scrollRestorePending()).toBe(true)

    // The order is the whole point, so record it rather than counting: the handed-over scroll must
    // come STRICTLY after the last restore. Equal-time is a fail; on a phone that is a coin toss.
    const order = record()
    afterScrollRestore(() => order.push('handed over'))
    expect(order).toEqual([]) // not while the page is being put back
    rafs.forEach((fn) => fn(0))
    expect(order).toEqual(['scrollTo']) // the next-frame re-assert, alone
    vi.advanceTimersByTime(400)
    expect(order).toEqual(['scrollTo', 'handed over']) // no keyboard, so no late re-assert
    expect(order.indexOf('handed over')).toBeGreaterThan(order.lastIndexOf('scrollTo'))
    expect(scrollRestorePending()).toBe(false)
    vi.advanceTimersByTime(1000)
    expect(order.at(-1)).toBe('handed over') // and nothing undoes it afterwards
  })

  it('hands over after the late re-assert when the sheet closed with the keyboard up', async () => {
    viewport(460)
    const rafs = holdFrames()
    await setSheets([sheet('effort-picker')])
    await setSheets([])
    const order = record()
    afterScrollRestore(() => order.push('handed over'))
    rafs.forEach((fn) => fn(0))
    vi.advanceTimersByTime(400)
    expect(order).toEqual(['scrollTo', 'scrollTo', 'handed over'])
  })

  it("waits for a second sheet that closes inside the first one's window", async () => {
    const rafs = holdFrames()
    await setSheets([sheet('one')])
    await setSheets([])
    const order = record()
    afterScrollRestore(() => order.push('handed over'))
    vi.advanceTimersByTime(200)
    await setSheets([sheet('two')]) // and another one closes
    await setSheets([])
    rafs.forEach((fn) => fn(0))
    rafs.length = 0
    vi.advanceTimersByTime(160) // past the FIRST deadline
    expect(order).not.toContain('handed over') // the sequence moved; so does the queue
    vi.advanceTimersByTime(200) // past the second one
    expect(order.at(-1)).toBe('handed over')
    expect(order.indexOf('handed over')).toBeGreaterThan(order.lastIndexOf('scrollTo'))
    vi.advanceTimersByTime(1000)
    expect(order.filter((x) => x === 'handed over')).toHaveLength(1)
  })

  it('waits while a new sheet has pinned the page again', async () => {
    holdFrames()
    await setSheets([sheet('one')])
    await setSheets([])
    const ran = vi.fn()
    afterScrollRestore(ran)
    await setSheets([sheet('two')]) // opened inside the window: the page is pinned again
    vi.advanceTimersByTime(400)
    expect(ran).not.toHaveBeenCalled()
    await setSheets([])
    vi.advanceTimersByTime(400)
    expect(ran).toHaveBeenCalledTimes(1)
  })

  // A clock that reads coarse (privacy.resistFingerprinting rounds Date.now to 100 ms) can make
  // the last re-assert look early against the deadline. The hand-over happens there all the same,
  // and nothing asked for after it is left waiting for a close that is over.
  it('hands over on the last re-assert even when the clock reads behind the deadline', async () => {
    viewport(800)
    holdFrames()
    await setSheets([sheet('effort-picker')])
    await setSheets([])
    const ran = vi.fn()
    afterScrollRestore(ran)
    vi.setSystemTime(Date.now() - 100) // the clock now reads 100 ms behind
    vi.advanceTimersByTime(360)
    expect(ran).toHaveBeenCalledTimes(1)
    expect(scrollRestorePending()).toBe(false)
    const later = vi.fn()
    afterScrollRestore(later)
    expect(later).toHaveBeenCalledTimes(1)
  })

  it('runs a scroll of its own straight away when no sheet is closing', () => {
    vi.advanceTimersByTime(1000) // whatever closed earlier is long done
    expect(scrollRestorePending()).toBe(false)
    const ran = vi.fn()
    afterScrollRestore(ran)
    expect(ran).toHaveBeenCalledTimes(1) // the plain checkbox tick's path
  })
})
