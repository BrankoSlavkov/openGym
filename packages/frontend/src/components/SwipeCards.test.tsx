import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import SwipeCards, { cardAxis, cardCommits, type SwipeCardsProps } from './SwipeCards.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLElementTagNameMap['div']
let root: TestRoot
let props: React.JSX.IntrinsicAttributes&SwipeCardsProps

beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.append(host)
  root = mountRoot(host)
  props = {
    children: null,
    index: 0,
    count: 3,
    revision: { id: 'session' },
    onNavigate: vi.fn(),
    renderPreview: (direction) => <div>Adjacent {direction}</div>,
  }
})

afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

const render = () =>
  interact(() =>
    root.render(
      <SwipeCards {...props}>
        <div>
          Current card<button>Set control</button>
        </div>
      </SwipeCards>,
    ),
  )

function pointer(
  type: string,
  x: number,
  y = 20,
  target = host.querySelector<HTMLElement>('[data-testid="workout-swipe-surface"]'),
  pointerType = 'touch',
  timeStamp?: number|null|undefined,
) {
  const event = new Event(type, { bubbles: true })
  Object.assign(event, { pointerId: 1, pointerType, clientX: x, clientY: y })
  if (timeStamp != null) Object.defineProperty(event, 'timeStamp', { value: timeStamp })
  void interact(() => requiredTestValue(target).dispatchEvent(event))
}

describe('SwipeCards', () => {
  it('shows an inert adjacent card while keeping navigation pending until the animation completes', () => {
    void render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)

    const preview = host.querySelector<HTMLElement>('.workout-swipe-preview')
    expect(requiredTestValue(preview).textContent).toContain('Adjacent 1')
    expect(requiredTestValue(preview).getAttribute('aria-hidden')).toBe('true')
    expect(requiredTestValue(preview).hasAttribute('inert')).toBe(true)
    expect(props.onNavigate).not.toHaveBeenCalled()

    pointer('pointerup', 100)
    expect(props.onNavigate).not.toHaveBeenCalled()
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeNull()
  })

  it('cancels short, vertical, interrupted, and stale gestures without navigating', () => {
    void render()

    pointer('pointerdown', 200)
    pointer('pointermove', 170)
    pointer('pointerup', 170)
    void interact(() => vi.advanceTimersByTime(201))

    pointer('pointerdown', 200)
    pointer('pointermove', 170, 100)
    pointer('pointerup', 170, 100)

    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointercancel', 100)
    void interact(() => vi.advanceTimersByTime(201))

    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    props = { ...props, revision: { id: 'changed' } }
    void render()
    void interact(() => vi.advanceTimersByTime(201))

    expect(props.onNavigate).not.toHaveBeenCalled()
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeNull()
  })

  it('resists unavailable edges and leaves mouse input alone', () => {
    void render()

    pointer('pointerdown', 100)
    pointer('pointermove', 240)
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeNull()
    pointer('pointerup', 240)
    void interact(() => vi.advanceTimersByTime(201))

    pointer('pointerdown', 250, 20, undefined, 'mouse')
    pointer('pointermove', 100, 20, undefined, 'mouse')
    pointer('pointerup', 100, 20, undefined, 'mouse')

    expect(props.onNavigate).not.toHaveBeenCalled()
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeNull()
  })

  // #431: buttons, fields, the tick and the animation cover most of a card, and a swipe that
  // started on any of them did nothing. It turns the card now, and the control does not act.
  it('turns the card from a swipe that starts on a control, and swallows the click it leaves', () => {
    const clicked = vi.fn()
    void interact(() =>
      root.render(
        <SwipeCards {...props}>
          <div>
            Current card<button onClick={clicked}>Set control</button>
          </div>
        </SwipeCards>,
      ),
    )
    const button = host.querySelector('button')
    pointer('pointerdown', 250, 20, button)
    pointer('pointermove', 100, 20, button)
    pointer('pointerup', 100, 20, button)
    void interact(() => requiredTestValue(button).click())
    expect(clicked).not.toHaveBeenCalled()
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)

    // A plain tap is still a tap.
    pointer('pointerdown', 250, 20, button)
    pointer('pointerup', 250, 20, button)
    void interact(() => requiredTestValue(button).click())
    expect(clicked).toHaveBeenCalledTimes(1)
  })

  it('leaves sliders, chip rows, set rows and a field being typed in alone', () => {
    void interact(() =>
      root.render(
        <SwipeCards {...props}>
          <div>
            <input type="range" />
            <div className="chips">
              <span className="chip">Chip</span>
            </div>
            <div data-swipe-ignore="">
              <span className="row">Set row</span>
            </div>
            <input className="field" />
          </div>
        </SwipeCards>,
      ),
    )
    const field = host.querySelector<HTMLElement>('.field')
    ;requiredTestValue(field).focus()
    for (const target of [
      host.querySelector<HTMLInputElement>('input[type="range"]'),
      host.querySelector<HTMLElement>('.chip'),
      host.querySelector<HTMLElement>('.row'),
      field,
    ]) {
      pointer('pointerdown', 250, 20, target)
      pointer('pointermove', 100, 20, target)
      pointer('pointerup', 100, 20, target)
      void interact(() => vi.advanceTimersByTime(201))
    }
    expect(props.onNavigate).not.toHaveBeenCalled()
  })

  it('a tap does not hold up the swipe that follows it', () => {
    void render()
    pointer('pointerdown', 250)
    pointer('pointerup', 250)
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('a short quick flick turns the card, the same distance slowly does not', () => {
    void render()
    pointer('pointerdown', 250, 20, undefined, 'touch', 0)
    pointer('pointermove', 235, 20, undefined, 'touch', 16)
    pointer('pointermove', 210, 20, undefined, 'touch', 32)
    pointer('pointerup', 205, 20, undefined, 'touch', 48)
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)

    vi.mocked(props.onNavigate).mockClear()
    pointer('pointerdown', 250, 20, undefined, 'touch', 1000)
    pointer('pointermove', 235, 20, undefined, 'touch', 1200)
    pointer('pointermove', 210, 20, undefined, 'touch', 1400)
    pointer('pointerup', 205, 20, undefined, 'touch', 1600)
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).not.toHaveBeenCalled()
  })

  it('a diagonal that leans sideways is watched, then turns the card', () => {
    void render()
    pointer('pointerdown', 250, 20)
    pointer('pointermove', 240, 29) // 10 across, 9 down: too close to call yet
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeNull()
    pointer('pointermove', 200, 50)
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeTruthy()
    pointer('pointerup', 150, 60)
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('cancels a pending commit when timer or timed-work ownership changes', () => {
    props = { ...props, timerKey: 'rest:0', workKey: null }
    void render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    props = { ...props, timerKey: 'rest:1' }
    void render()
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).not.toHaveBeenCalled()

    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointerup', 100)
    props = { ...props, workKey: 'work:0' }
    void render()
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).not.toHaveBeenCalled()
  })

  it('keeps dragging when pointer capture transfers from a child to the surface', () => {
    void render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('lostpointercapture', 100, 20, host.querySelector<HTMLElement>('.workout-swipe-card > div'))
    expect(host.querySelector<HTMLElement>('.workout-swipe-preview')).toBeTruthy()
    pointer('pointerup', 100)
    void interact(() => vi.advanceTimersByTime(201))
    expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  // In Arabic the exercises run from right to left like the text, so the next card lies to the
  // left and comes in with a swipe to the right — the mirror of every gesture above.
  describe('right to left', () => {
    beforeEach(() => {
      document.documentElement.dir = 'rtl'
    })
    afterEach(() => {
      document.documentElement.dir = ''
    })

    it('a swipe to the right brings the next card in from the left', () => {
      props = { ...props, index: 1 }
      void render()
      pointer('pointerdown', 100)
      pointer('pointermove', 250)
      const preview = host.querySelector<HTMLElement>('.workout-swipe-preview')
      expect(requiredTestValue(preview).textContent).toContain('Adjacent 1')
      expect(requiredTestValue(preview).style.transform).toContain('-100%')
      pointer('pointerup', 250)
      void interact(() => vi.advanceTimersByTime(201))
      expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(1)
    })

    it('a swipe to the left goes back to the previous card', () => {
      props = { ...props, index: 1 }
      void render()
      pointer('pointerdown', 250)
      pointer('pointermove', 100)
      expect($(host, '.workout-swipe-preview').textContent).toContain('Adjacent -1')
      pointer('pointerup', 100)
      void interact(() => vi.advanceTimersByTime(201))
      expect(props.onNavigate).toHaveBeenCalledExactlyOnceWith(-1)
    })
  })
})

describe('cardAxis', () => {
  it('waits for 8 px, gives anything as vertical as it is sideways to the scroll', () => {
    expect(cardAxis(7, 0)).toBeNull()
    expect(cardAxis(8, 0)).toBe('x')
    expect(cardAxis(9, 9)).toBe('y')
    expect(cardAxis(2, 10)).toBe('y')
  })
  it('locks a clearly sideways move at once and a leaning diagonal by 24 px', () => {
    expect(cardAxis(12, 10)).toBe('x')
    expect(cardAxis(-12, 10)).toBe('x')
    expect(cardAxis(11, 10)).toBeNull()
    expect(cardAxis(24, 23)).toBe('x')
  })
})

describe('cardCommits', () => {
  it('turns past 70 px, or on a flick past 30 px the way the card moved', () => {
    expect(cardCommits(-70, 0)).toBe(true)
    expect(cardCommits(-69, 0)).toBe(false)
    expect(cardCommits(-30, 0, -0.4)).toBe(true)
    expect(cardCommits(-29, 0, -2)).toBe(false)
    expect(cardCommits(-40, 0, 0.5)).toBe(false) // flicked back the other way
    expect(cardCommits(80, 90)).toBe(false) // ended up more vertical than sideways
  })
})
