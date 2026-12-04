/** @jsxImportSource @solidjs/web */
import { mediaQueryFixture } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// The edge swipe back installed on a page with a back button, and the swipes that were there
// first: a set row, the workout's swipe cards and a slider still get every touch that does not
// start in the edge, and a touch that does is the page's, not theirs.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createComponent } from 'solid-js'
import SwipeRow from '../components/SwipeRow.solid.tsx'
import { Slider } from '../components/ui.solid.ts'
import { installEdgeSwipeBack } from './edge-swipe-back.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const pe = (type: string, x: number, t = 0, y = 100) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(e, {
    pointerId: { value: 1 },
    pointerType: { value: 'touch' },
    clientX: { value: x },
    clientY: { value: y },
    timeStamp: { value: t },
    button: { value: 0 },
  })
  return e
}

let app: HTMLElementTagNameMap['div'],
  host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  stop: () => void,
  back: HTMLElementTagNameMap['button'],
  widthDesc: PropertyDescriptor | undefined
beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
  widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    get(this: void) {
      return 360
    },
    configurable: true,
  })
  window.matchMedia = vi.fn(() => mediaQueryFixture(false))
  document.documentElement.dir = 'ltr'
  app = document.createElement('div')
  app.id = 'app'
  back = document.createElement('button')
  back.setAttribute('data-back', '')
  back.onclick = vi.fn()
  host = document.createElement('div')
  app.append(back, host)
  document.body.append(app)
  root = mountRoot(host)
  stop = installEdgeSwipeBack(window, { enabled: true })
})
afterEach(() => {
  stop()
  void interact(() => root.unmount())
  app.remove()
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc)
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
  vi.useRealTimers()
})

const drag = async (el: { dispatchEvent: (arg0: Event) => void }, xs: number[]) => {
  let t = 0
  await interactAsync(async () => {
    el.dispatchEvent(pe('pointerdown', xs[0], t))
  })
  for (const x of xs.slice(1))
    await interactAsync(async () => {
      el.dispatchEvent(pe('pointermove', x, (t += 20)))
    })
  await interactAsync(async () => {
    el.dispatchEvent(pe('pointerup', xs[xs.length - 1], t + 20))
  })
  await interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 900))
  })
}

describe('next to the swipes that were there first', () => {
  it("a set row still deletes from a swipe that starts mid-row; from the edge it is the page's", async () => {
    const onDelete = vi.fn(),
      onCopy = vi.fn()
    await interactAsync(async () => {
      root.render(() =>
        createComponent(SwipeRow, {
          onDelete,
          onCopy,
          get children() {
            return Object.assign(document.createElement('span'), { textContent: 'row' })
          },
        }),
      )
    })
    const row = host.querySelector<HTMLElement>('.swrow')
    await drag(requiredTestValue(row), [340, 316, 291, 256, 180, 100, 30])
    expect(onDelete).toHaveBeenCalledTimes(1)
    expect(back.onclick).not.toHaveBeenCalled()

    await drag(requiredTestValue(row), [6, 30, 120, 200, 260]) // a copy swipe would go right; this one is the edge
    expect(onCopy).not.toHaveBeenCalled()
    expect(back.onclick).toHaveBeenCalledTimes(1)
  })

  // The workout cards' case is SwipeCards.solid.test.tsx (migration-plan.md, D9).

  it('a slider still follows the finger', async () => {
    const onChange = vi.fn()
    void interact(() => root.render(() => <Slider value={80} min={0} max={300} step={1} onChange={onChange} />))
    const el = host.querySelector<HTMLElement>('.sld')
    vi.spyOn(requiredTestValue(el), 'getBoundingClientRect').mockReturnValue(new DOMRect(50, 0, 300, 20))
    interact(() => {
      requiredTestValue(el).dispatchEvent(pe('pointerdown', 300))
    })
    expect(onChange).toHaveBeenLastCalledWith(250)
    interact(() => {
      window.dispatchEvent(pe('pointermove', 320))
    })
    expect(onChange).toHaveBeenLastCalledWith(270)
    interact(() => {
      window.dispatchEvent(pe('pointerup', 320))
    })
    expect(back.onclick).not.toHaveBeenCalled()
  })
})
