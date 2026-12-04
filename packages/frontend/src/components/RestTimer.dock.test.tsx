import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import RestTimer, { applyRestLeft } from './RestTimer.tsx'
import { useUI } from '../store/useUI.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn() }))

let host: HTMLElementTagNameMap['div'], root: TestRoot, originalS: ProfileState | undefined

beforeEach(() => {
  vi.useFakeTimers()
  originalS = useStore.getState().S
  useStore.setState({ S: { ...originalS, sound: false } })
  useUI.setState({ timer: null, work: null, timerFlashId: 0, sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  interact(() => root.unmount())
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useUI.setState({ sheets: [] })
  useStore.setState({ S: originalS })
  host.remove()
  vi.useRealTimers()
})

const mount = () => interact(() => root.render(() => <RestTimer />))
const sheetHost = () => {
  const el = document.createElement('div')
  document.body.appendChild(el)
  const r = mountRoot(el)
  const sheet = useUI.getState().sheets.at(-1)
  const view = requiredTestValue(requiredTestValue(sheet).view)
  interact(() => r.render(() => view(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))))
  return { el, r }
}

// v1.3.11: one docked row; the clock is a button that opens the wheel at the time left.
describe('the docked rest bar', () => {
  it('is one row: the clock with its label, then −15, +15, pause and Skip', () => {
    interact(() => useUI.getState().startRest(90, 0))
    mount()
    const bar = host.querySelector<HTMLElement>('#timer.rest')
    expect($(requiredTestValue(bar), 'button.tclock .t').textContent).toBe('1:30')
    expect($(requiredTestValue(bar), '.tclock .lbl').textContent).toBe('Rest')
    expect(
      [...requiredTestValue(bar).querySelectorAll<HTMLElement>('.acts > button')].map(
        (b) => b.getAttribute('aria-label') || (b.querySelector<HTMLElement>('.on') || b).textContent.trim(),
      ),
    ).toEqual(['Less time, 15 seconds', 'More time, 15 seconds', 'Pause', 'Skip'])
    // What is drawn stays the short "15s" on both: only the spoken name tells them apart.
    expect(
      [...requiredTestValue(bar).querySelectorAll<HTMLElement>('.acts > button.adj')].map((b) => b.textContent.trim()),
    ).toEqual(['15s', '15s'])
    expect($(requiredTestValue(bar), '.tclock').getAttribute('aria-label')).toBe('1:30. Change the time left')
  })

  // QA 10-05: Ready used to drop the pause button and reflow the row, so the spot +15 had been
  // in became −15. The slots stay put now: the pause slot is kept (inert, invisible) and Skip
  // carries Dismiss in the same cell, so its width does not change either.
  it('keeps every button in its slot when the rest turns Ready', () => {
    interact(() => useUI.getState().startRest(1, 0))
    mount()
    const slots = () =>
      [...host.querySelectorAll<HTMLElement>('#timer .acts > button')].map(
        (b) => requiredTestValue(b.className.match(/adj|pause-slot|pause|skip/))[0],
      )
    expect(slots()).toEqual(['adj', 'adj', 'pause', 'skip'])
    expect($(host, '#timer .t').dataset.alt).toBe('Ready')
    const skipCell = () =>
      [...host.querySelectorAll<HTMLElement>('#timer .skip > span:not(.skip-probe) > span')]
        .map((s) => s.textContent)
        .sort((a, b) => (String(a) < String(b) ? -1 : String(a) > String(b) ? 1 : 0))
    expect(skipCell()).toEqual(['Dismiss', 'Skip'])
    interact(() => vi.advanceTimersByTime(1000))
    expect($(host, '#timer .t').textContent).toBe('Ready')
    expect(slots()).toEqual(['adj', 'adj', 'pause-slot', 'skip'])
    expect($(host, '#timer .t').dataset.alt).toBe('0:00')
    expect(skipCell()).toEqual(['Dismiss', 'Skip'])
    const stand = host.querySelector<HTMLButtonElement>('#timer .pause-slot')
    expect(requiredTestValue(stand).disabled).toBe(true)
    expect(requiredTestValue(stand).getAttribute('aria-hidden')).toBe('true')
    expect(requiredTestValue(stand).tabIndex).toBe(-1)
    expect($(host, '#timer .skip .off').getAttribute('aria-hidden')).toBe('true')
  })

  it('shows Skip as an icon, named in full, when its label does not fit, and Dismiss as × once Ready', () => {
    let measure: (() => void) | undefined
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          measure = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const rect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      const r = rect.call(this)
      // oxlint-disable-next-line typescript/no-misused-spread -- The fixture deliberately copies enumerable overrides, not browser prototypes.
      return this.parentElement?.classList.contains('skip-probe') ? { ...Object.assign({}, r), width: 400 } : r
    }
    try {
      interact(() => useUI.getState().startRest(1, 0))
      mount()
      const skip = host.querySelector<HTMLElement>('#timer .skip')
      expect(requiredTestValue(skip).classList.contains('icon-only')).toBe(false)
      interact(requiredTestValue(measure))
      expect(requiredTestValue(skip).classList.contains('icon-only')).toBe(true)
      expect(requiredTestValue(skip).getAttribute('aria-label')).toBe('Skip')
      expect(requiredTestValue(skip).querySelector<HTMLElement>('.on')).toBeNull()
      expect(requiredTestValue(skip).querySelector('svg')).toBeTruthy()
      interact(() => vi.advanceTimersByTime(1000))
      expect($(host, '#timer .skip').getAttribute('aria-label')).toBe('Dismiss')
      interact(() => $(host, '#timer .skip').click())
      expect(useUI.getState().timer).toBeNull()
    } finally {
      Element.prototype.getBoundingClientRect = rect
      vi.unstubAllGlobals()
    }
  })

  it('says Paused under the clock while the rest is held', () => {
    interact(() => useUI.getState().startRest(90, 0))
    mount()
    interact(() => $(host, '#timer .pause').click())
    expect($(host, '#timer .tclock .lbl').textContent).toBe('Paused')
  })

  it('keeps the dock and its displayed values when another set starts the same rest', () => {
    interact(() => useUI.getState().startRest(90, 0, { forSet: 0 }))
    mount()
    const bar = $(host, '#timer')
    const mutations = new MutationObserver(() => {})
    mutations.observe(bar, { attributes: true, childList: true, characterData: true, subtree: true })
    try {
      interact(() => useUI.getState().startRest(90, 0, { forSet: 1 }))
      expect($(host, '#timer')).toBe(bar)
      expect(mutations.takeRecords()).toEqual([])
      expect(useUI.getState().timer).toMatchObject({ left: 90, forIdx: 0, forSet: 1 })
    } finally {
      mutations.disconnect()
    }
  })

  it('opens the wheel at the time left, and Done sets the rest to what was picked', () => {
    interact(() => useUI.getState().startRest(90, 3))
    mount()
    interact(() => vi.advanceTimersByTime(10_000))
    interact(() => $(host, '#timer .tclock').click())
    const { el, r } = sheetHost()
    expect($(el, 'h3').textContent).toBe('Time left')
    expect($(el, '.dw-read').textContent).toBe('1:20')
    interact(() => r.unmount())
    el.remove()
    interact(() => applyRestLeft(120))
    expect(useUI.getState().timer).toMatchObject({ left: 120, forIdx: 3 })
    expect($(host, '#timer .t').textContent).toBe('2:00')
  })

  it('ends the rest at 0:00, and starts a fresh one when the old one had run out', () => {
    interact(() => useUI.getState().startRest(30, 1))
    interact(() => applyRestLeft(0))
    expect(useUI.getState().timer).toBeNull()

    interact(() => useUI.getState().startRest(1, 2))
    interact(() => vi.advanceTimersByTime(1000))
    expect(requiredTestValue(useUI.getState().timer).ready).toBe(true)
    interact(() => applyRestLeft(45))
    expect(useUI.getState().timer).toMatchObject({ left: 45, total: 45, forIdx: 2 })
    expect(requiredTestValue(useUI.getState().timer).ready).toBeUndefined()
  })

  it('Done on an untouched wheel leaves the rest alone', () => {
    // still counting: the seconds that passed while the wheel was open are not given back
    interact(() => useUI.getState().startRest(60, 0))
    mount()
    interact(() => $(host, '#timer .tclock').click())
    interact(() => vi.advanceTimersByTime(10_000))
    let { el, r } = sheetHost()
    interact(() => {
      requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Done')).click()
    })
    interact(() => r.unmount())
    el.remove()
    expect(requiredTestValue(useUI.getState().timer).left).toBe(50)

    // ran out meanwhile: no fresh rest nobody asked for
    interact(() => useUI.getState().startRest(5, 2))
    interact(() => $(host, '#timer .tclock').click())
    interact(() => vi.advanceTimersByTime(5000))
    expect(requiredTestValue(useUI.getState().timer).ready).toBe(true)
    ;({ el, r } = sheetHost())
    interact(() => {
      requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Done')).click()
    })
    interact(() => r.unmount())
    el.remove()
    expect(useUI.getState().timer).toMatchObject({ ready: true, left: 0 })

    // a switch-sides pause that ended does not turn into a plain rest
    interact(() => useUI.getState().startRest(5, 1, { kind: 'switch' }))
    interact(() => $(host, '#timer .tclock').click())
    interact(() => vi.advanceTimersByTime(5000))
    expect(useUI.getState().timer).toBeNull()
    ;({ el, r } = sheetHost())
    interact(() => {
      requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Done')).click()
    })
    interact(() => r.unmount())
    el.remove()
    expect(useUI.getState().timer).toBeNull()
  })

  it('+15 s stops at the wheel maximum of 15:00', () => {
    interact(() => useUI.getState().startRest(890, 0))
    mount()
    interact(() => useUI.getState().addRest(15))
    expect(useUI.getState().timer).toMatchObject({ left: 900, total: 900 })
    interact(() => useUI.getState().addRest(15))
    expect(requiredTestValue(useUI.getState().timer).left).toBe(900)
    expect(host.querySelectorAll<HTMLButtonElement>('#timer .adj')[1].disabled).toBe(true)
    interact(() => useUI.getState().addRest(-15))
    expect(requiredTestValue(useUI.getState().timer).left).toBe(885)
  })

  it('keeps a paused rest paused at the new time', () => {
    interact(() => useUI.getState().startRest(90, 0))
    interact(() => useUI.getState().pauseRest())
    interact(() => applyRestLeft(60))
    expect(useUI.getState().timer).toMatchObject({ left: 60, paused: true })
  })
})
