/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Swipe-to-dismiss with a mouse (modals/sheet-drag.ts through modals/Sheet.solid.tsx): sliders and
// sideways strips keep their gestures, the axis locks, and a fast flick dismisses where a slow
// short pull does not.
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Modals from './Modals.solid.tsx'
import { interactAsync } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import {
  mountHost,
  mouse,
  mouseupOutside,
  setSheets,
  sheet,
  sheets,
  unmountHost,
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

/** The open sheet's element, scrolled to its top. */
function sheetEl(): HTMLElement {
  const el = requiredTestValue(m?.host.querySelector<HTMLElement>('.sheet'))
  el.scrollTop = 0
  return el
}

describe('Modals mouse dragging', () => {
  it('leaves range sliders opted out of sheet dragging', async () => {
    await setSheets([sheet('slider', { view: () => <input type="range" /> })])
    const el = sheetEl()
    const slider = el.querySelector('input[type="range"]')

    await interactAsync(async () => {
      mouse(slider, 'mousedown', 10)
      mouse(el, 'mousemove', 150)
      mouseupOutside()
    })

    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })

  it('leaves a range slider in React content opted out too', async () => {
    await setSheets([sheet('react-slider', { render: () => createElement('input', { type: 'range' }) })])
    const el = sheetEl()
    const slider = el.querySelector('input[type="range"]')
    expect(slider).not.toBeNull() // drawn by the React island

    await interactAsync(async () => {
      mouse(slider, 'mousedown', 10)
      mouse(el, 'mousemove', 150)
      mouseupOutside()
    })

    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })

  it('releases a drag when mouseup occurs outside the sheet', async () => {
    // a slow pull: synthetic events fire in the same tick, which would read as a flick
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    await setSheets([sheet('drag')])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10)
      now = 300
      mouse(el, 'mousemove', 60)
    })
    expect(el.style.transform).toBe('translateY(50px)')

    await interactAsync(async () => {
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')

    await interactAsync(async () => {
      mouse(el, 'mousemove', 120)
    })
    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })
})

describe('Modals drag axis lock and dismiss', () => {
  it('ignores a sideways gesture instead of wobbling the sheet', async () => {
    await setSheets([sheet('x')])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10, 10)
      mouse(el, 'mousemove', 20, 60)
      // once locked to x, even a clearly downward move stays with the horizontal gesture
      mouse(el, 'mousemove', 120, 70)
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })

  it('leaves horizontal chip strips to their own scrolling', async () => {
    await setSheets([
      sheet('chips', {
        view: () => (
          <div class="chips">
            <button class="chip">a</button>
          </div>
        ),
      }),
    ])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el.querySelector('.chip'), 'mousedown', 10)
      mouse(el, 'mousemove', 150)
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })

  it('snaps back to zero when the pull reverses instead of scrolling while offset', async () => {
    await setSheets([sheet('rev')])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10)
      mouse(el, 'mousemove', 110)
    })
    expect(el.style.transform).toBe('translateY(100px)')

    await interactAsync(async () => {
      mouse(el, 'mousemove', 5)
    })
    expect(el.style.transform).toBe('translateY(0px)')

    await interactAsync(async () => {
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })

  it('dismisses on a short but fast flick', async () => {
    vi.useFakeTimers()
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    await setSheets([sheet('flick')])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10)
      now = 20
      mouse(el, 'mousemove', 40)
      now = 60
      mouse(el, 'mousemove', 80) // 70px in 60ms: ~1 px/ms
      mouseupOutside()
    })
    expect(el.style.transform).toBe('translateY(110%)')
    await interactAsync(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(sheets()).toHaveLength(0)
  })

  it('does not dismiss a locked sheet on a flick', async () => {
    vi.useFakeTimers()
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    await setSheets([sheet('locked', { locked: true })])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10)
      now = 20
      mouse(el, 'mousemove', 40)
      now = 60
      mouse(el, 'mousemove', 80)
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')
    await interactAsync(async () => {
      vi.advanceTimersByTime(200)
    })
    expect(sheets()).toHaveLength(1)
  })

  it('keeps a short slow pull open', async () => {
    let now = 0
    vi.spyOn(performance, 'now').mockImplementation(() => now)
    await setSheets([sheet('slow')])
    const el = sheetEl()

    await interactAsync(async () => {
      mouse(el, 'mousedown', 10)
      now = 400
      mouse(el, 'mousemove', 80)
      mouseupOutside()
    })
    expect(el.style.transform).toBe('')
    expect(sheets()).toHaveLength(1)
  })
})
