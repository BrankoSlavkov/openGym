import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The real pieces together: the real Workout view, the real Modals with its scroll restore, the
// real useUI and the real effort picker. Rating a set in a superset closes the picker AND ticks
// the set in one tap, so the sheet's restore and the card's "bring the partner's row into view"
// are asked for in the same commit. Each half is tested alone elsewhere with the other mocked;
// only both together show the order they land in, and the order is the bug.
import React from 'react'
import { beforeAll, afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { loadSolidSheets } from '../components/sheets/solid-sheets-lazy.ts'
import { workoutView } from './workout/workout-screen.test-util.ts'
import Modals from '../components/Modals.solid.tsx'
import { useUI } from '../store/useUI.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

beforeAll(() => loadSolidSheets())

vi.mock('../lib/sound.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/sound.ts')>()),
  beep: vi.fn(),
  chime: vi.fn(),
  unlock: vi.fn(),
  vibrate: vi.fn(),
}))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(() => Promise.resolve({})),
  IS_APPLE: false,
  IS_ANDROID: false,
  BIO: 'biometrics',
}))
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../components/Media.tsx', () => ({ default: () => null }))

let host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  sheetHost: HTMLDivElement,
  sheetRoot: TestRoot,
  originalS: ProfileState,
  scrolls: (string | Element)[],
  rafs: FrameRequestCallback[]

const row = () => ({ w: 60, r: 5, done: false })
const entry = (id: string, sg?: string) => ({
  id,
  sg,
  target: { mode: 'reps', sets: 2, reps: 5, weight: 60, bodyweight: false },
  sets: [row(), row()],
})

// The restore window is module state in modals/scroll-restore.ts, kept as a time. Each test's fake clock starts
// a minute past the previous one's, so a sheet an earlier test closed is long done.
let clock = Date.now()

beforeEach(() => {
  vi.useFakeTimers({ now: (clock += 60_000) })
  originalS = useStore.getState().S
  scrolls = []
  rafs = []

  window.scrollTo = vi.fn(() => scrolls.push('scrollTo'))
  window.requestAnimationFrame = (fn) => {
    rafs.push(fn)
    return rafs.length
  }
  window.cancelAnimationFrame = () => {}
  Element.prototype.scrollIntoView = vi.fn(function (this: Element) {
    scrolls.push(this)
  })

  const S = JSON.parse(JSON.stringify(DEF))
  S.workoutView = 'cards'
  S.effort = 'rir'
  S.restSec = 90
  S.sound = false
  // Bench and squat as one superset card, then a row press on its own.
  S.active = {
    id: 'a',
    name: 'Test',
    start: Date.now(),
    cur: 0,
    entries: [entry('0025', 'g'), entry('0043', 'g'), entry('0001')],
  }
  useStore.setState({ S, user: null })
  useUI.setState({ sheets: [], timer: null, work: null, toastMsg: '' })

  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  // The sheet host is Solid: a root of its own beside the React view.
  sheetHost = document.createElement('div')
  document.body.appendChild(sheetHost)
  sheetRoot = mountRoot(sheetHost)
})

afterEach(() => {
  interact(() => root.unmount())
  interact(() => sheetRoot.unmount())
  host.remove()
  sheetHost.remove()
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useUI.setState({ sheets: [] })
  useStore.setState({ S: originalS })
  document.body.style.position = ''
  vi.useRealTimers()
})

const mount = async () => {
  await interactAsync(async () => {
    root.render(workoutView())
    sheetRoot.render(() => Modals())
  })
}
const click = async (el: { dispatchEvent: (arg0: Event) => void }) => {
  expect(el).toBeTruthy()
  await interactAsync(async () => {
    el.dispatchEvent(new window.Event('click', { bubbles: true }))
  })
}
const runFrames = async () => {
  const queued = rafs
  rafs = []
  await interactAsync(async () => {
    queued.forEach((fn) => fn(0))
  })
}

describe('rating a superset set closes a sheet and moves the marker in one tap', () => {
  it('scrolls to the partner row after the sheet has finished putting the page back', async () => {
    await mount()
    const partnerRow = () => host.querySelectorAll<HTMLElement>('.setrow')[2]

    // The RIR cell of the first set of the first exercise.
    await click(requiredTestValue(host.querySelector<HTMLElement>('.setrow .effcell.is-empty')))
    expect(useUI.getState().sheets.length).toBe(1)
    expect(document.body.style.position).toBe('fixed') // the page is pinned behind the sheet
    await runFrames()
    scrolls.length = 0

    // Pick a level: the sheet closes, the set is ticked and the marker moves to the partner.
    await click(requiredTestValue(document.querySelector<HTMLElement>('.effpick .item.menu-item')))
    expect(useUI.getState().sheets.length).toBe(0)
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.active).entries[0].sets)[0].done).toBe(true)
    expect(requiredTestValue(useStore.getState().S.active).cur).toBe(1)
    expect(scrolls).toEqual(['scrollTo']) // the un-pin's restore, nothing else yet

    await runFrames()
    expect(scrolls).toEqual(['scrollTo', 'scrollTo']) // the next-frame re-assert

    await interactAsync(async () => {
      vi.advanceTimersByTime(349)
    })
    expect(scrolls).toEqual(['scrollTo', 'scrollTo']) // still nothing of the card's
    await interactAsync(async () => {
      vi.advanceTimersByTime(3)
    })

    // The card's scroll comes STRICTLY after the last restore, onto the partner's row.
    expect(scrolls).toEqual(['scrollTo', 'scrollTo', partnerRow()])

    // And nothing undoes it afterwards.
    await runFrames()
    await interactAsync(async () => {
      vi.advanceTimersByTime(1000)
    })
    expect(scrolls.filter((s) => s === 'scrollTo')).toHaveLength(2)
    expect(scrolls.at(-1)).toBe(partnerRow())
  })

  it('a plain tick still scrolls to the partner row at once', async () => {
    await mount()
    scrolls.length = 0
    await click(requiredTestValue(host.querySelector<HTMLElement>('[role="checkbox"]')))
    expect(requiredTestValue(useStore.getState().S.active).cur).toBe(1)
    expect(scrolls).toEqual([host.querySelectorAll<HTMLElement>('.setrow')[2]])
  })
})
