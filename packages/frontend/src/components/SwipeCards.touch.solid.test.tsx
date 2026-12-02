/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid swipe between exercises: where it may start, when it locks, and what it leaves alone.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact } from '../test-mount.ts'
import {
  card,
  host,
  onNavigate,
  pointer,
  preview,
  render,
  setUp,
  settle,
  surface,
  swipe,
  tearDown,
} from './swipe-cards.test-util.ts'

beforeEach(setUp)
afterEach(tearDown)

describe('where a swipe starts and when it locks (Solid SwipeCards)', () => {
  it('resists unavailable edges and leaves mouse input alone', () => {
    render()
    pointer('pointerdown', 100)
    pointer('pointermove', 240)
    expect(preview()).toBeNull()
    expect(card().style.transform).toBe(`translateX(${140 * 0.35}px)`)
    pointer('pointerup', 240)
    settle()
    swipe([250, 100], { type: 'mouse' })
    expect(card().style.transform).toBe('')
    settle()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  // #431: a swipe may start on a control, which then does not act.
  it('turns the card from a swipe that starts on a control, and swallows the click it leaves', () => {
    const clicked = vi.fn()
    const native = vi.fn()
    render({}, () => (
      <div>
        Current card<button onClick={() => clicked()}>Set control</button>
      </div>
    ))
    const button = $(host, 'button')
    button.addEventListener('click', native)
    swipe([250, 100], { on: button })
    interact(() => button.click())
    expect(clicked).not.toHaveBeenCalled()
    expect(native).not.toHaveBeenCalled()
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)

    // A plain tap is still a tap.
    pointer('pointerdown', 250, { on: button })
    pointer('pointerup', 250, { on: button })
    interact(() => button.click())
    expect(clicked).toHaveBeenCalledTimes(1)
  })

  it('swallows only for a moment: a click that comes later acts', () => {
    const clicked = vi.fn()
    render({}, () => <button onClick={() => clicked()}>Set control</button>)
    const button = $(host, 'button')
    swipe([250, 240], { on: button })
    settle(601)
    interact(() => button.click())
    expect(clicked).toHaveBeenCalledTimes(1)
  })

  it('leaves sliders, chip rows, set rows and a field being typed in alone', () => {
    render({}, () => (
      <div>
        <input type="range" />
        <div class="chips">
          <span class="chip">Chip</span>
        </div>
        <div data-swipe-ignore="">
          <span class="row">Set row</span>
        </div>
        <input class="field" />
      </div>
    ))
    const field = $<HTMLInputElement>(host, '.field')
    field.focus()
    for (const on of [$(host, 'input[type="range"]'), $(host, '.chip'), $(host, '.row'), field]) {
      swipe([250, 100], { on })
      settle()
    }
    expect(onNavigate).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(field)
  })

  it('takes the focus out of a field of the card once the swipe locks, not before', () => {
    render({}, () => (
      <div>
        <input class="field" />
        <span class="words">Words</span>
      </div>
    ))
    const field = $<HTMLInputElement>(host, '.field')
    field.focus()
    const on = $(host, '.words')
    pointer('pointerdown', 250, { on })
    pointer('pointermove', 245, { on })
    expect(document.activeElement).toBe(field)
    pointer('pointermove', 230, { on })
    expect(document.activeElement).not.toBe(field)
  })

  it('holds the page still only once it is turning the card', () => {
    render()
    const touchmove = () => {
      const event = new Event('touchmove', { bubbles: true, cancelable: true })
      surface().dispatchEvent(event)
      return event.defaultPrevented
    }
    pointer('pointerdown', 250)
    expect(touchmove()).toBe(false)
    pointer('pointermove', 100)
    expect(touchmove()).toBe(true)
    pointer('pointerup', 100)
    settle()
    expect(touchmove()).toBe(false)
  })

  it('a tap does not hold up the swipe that follows it', () => {
    render()
    pointer('pointerdown', 250)
    pointer('pointerup', 250)
    swipe([250, 100])
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('a short quick flick turns the card, the same distance slowly does not', () => {
    render()
    pointer('pointerdown', 250, { t: 0 })
    pointer('pointermove', 235, { t: 16 })
    pointer('pointermove', 210, { t: 32 })
    pointer('pointerup', 205, { t: 48 })
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)

    onNavigate.mockClear()
    pointer('pointerdown', 250, { t: 1000 })
    pointer('pointermove', 235, { t: 1200 })
    pointer('pointermove', 210, { t: 1400 })
    pointer('pointerup', 205, { t: 1600 })
    settle()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('a diagonal that leans sideways is watched, then turns the card', () => {
    render()
    pointer('pointerdown', 250)
    pointer('pointermove', 240, { y: 29 }) // 10 across, 9 down: too close to call yet
    expect(preview()).toBeNull()
    pointer('pointermove', 200, { y: 50 })
    expect(preview()).toBeTruthy()
    pointer('pointerup', 150, { y: 60 })
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })
})
