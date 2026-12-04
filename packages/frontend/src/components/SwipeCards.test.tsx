/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid swipe between exercises: when it turns the card, and what drops it. With
// SwipeCards.touch.solid.test.tsx, the React SwipeCards.test.tsx's cases, read from the DOM.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { mediaQueryFixture } from '../browser.test-util.ts'
import { installEdgeSwipeBack } from '../lib/edge-swipe-back.ts'
import { interact } from '../test-mount.ts'
import {
  card,
  change,
  host,
  onNavigate,
  pointer,
  preview,
  previews,
  render,
  root,
  setUp,
  settle,
  swipe,
  tearDown,
} from './swipe-cards.test-util.ts'

beforeEach(setUp)
afterEach(tearDown)

describe('SwipeCards (Solid)', () => {
  it('shows an inert adjacent card while keeping navigation pending until the animation completes', () => {
    render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    expect(preview()?.textContent).toBe('Adjacent 1')
    expect(preview()?.getAttribute('aria-hidden')).toBe('true')
    expect(preview()?.hasAttribute('inert')).toBe(true)
    expect(onNavigate).not.toHaveBeenCalled()

    pointer('pointerup', 100)
    expect(card().style.transition).toBe('transform 200ms ease-out')
    settle(199)
    expect(onNavigate).not.toHaveBeenCalled()
    settle(2)
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
    expect(preview()).toBeNull()
    expect(card().style.transform).toBe('')
  })

  it('puts the preview beside the card as it is drawn, not with the next move', () => {
    render({ index: 1 })
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    expect(card().style.transform).toBe('translateX(-150px)')
    expect(preview()?.style.transform).toBe('translateX(calc(100% + 12px + -150px))')
    const current = host.querySelector('.current')
    // Back past the start: the other neighbour, one preview at a time, and the card itself stays.
    pointer('pointermove', 300)
    expect(preview()?.textContent).toBe('Adjacent -1')
    expect(preview()?.style.transform).toBe('translateX(calc(-100% - 12px + 50px))')
    expect(previews.mock.calls).toEqual([[1], [-1]])
    expect(host.querySelector('.current')).toBe(current)
  })

  it('draws the preview once however many moves the swipe takes', () => {
    render()
    swipe([250, 240, 200, 150, 120, 100])
    expect(previews).toHaveBeenCalledTimes(1)
  })

  it('cancels short, vertical, interrupted, and stale gestures without navigating', () => {
    render()
    swipe([200, 170])
    settle()

    pointer('pointerdown', 200)
    pointer('pointermove', 170, { y: 100 })
    expect(preview()).toBeNull()
    pointer('pointerup', 170, { y: 100 })

    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('pointercancel', 100)
    settle()

    swipe([250, 100])
    change({ revision: { id: 'changed' } })
    expect(preview()).toBeNull()
    expect(card().style.transform).toBe('')
    settle()

    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('drops a swipe the finger is still making when the card changes under it', () => {
    render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    change({ count: 2 })
    expect(preview()).toBeNull()
    pointer('pointermove', 60)
    pointer('pointerup', 60)
    settle()
    expect(onNavigate).not.toHaveBeenCalled()
    // The next one turns the card.
    swipe([250, 100])
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('cancels a pending commit when timer or timed-work ownership changes', () => {
    render({ timerKey: 'rest:0', workKey: null })
    swipe([250, 100])
    change({ timerKey: 'rest:1' })
    expect(preview()).toBeNull()
    settle()
    swipe([250, 100])
    change({ workKey: 'work:0' })
    expect(preview()).toBeNull()
    settle()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  it('keeps dragging when pointer capture transfers from a child to the surface, and stops when it is lost', () => {
    render()
    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('lostpointercapture', 100, { on: host.querySelector('.current') })
    expect(preview()).toBeTruthy()
    pointer('pointerup', 100)
    // Letting go loses the capture too; the card still turns.
    pointer('lostpointercapture', 100)
    settle()
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)

    pointer('pointerdown', 250)
    pointer('pointermove', 100)
    pointer('lostpointercapture', 100)
    expect(preview()).toBeNull()
  })

  it('turns the card at once with reduced motion', () => {
    vi.spyOn(window, 'matchMedia').mockReturnValue(mediaQueryFixture(true))
    render()
    swipe([250, 100])
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
  })

  it('does not turn the card after it is gone', () => {
    render()
    swipe([250, 100])
    interact(() => root.unmount())
    settle()
    expect(onNavigate).not.toHaveBeenCalled()
  })

  // The set row's and the slider's cases are in lib/edge-swipe-back.coexist.test.tsx.
  it('turns from a swipe that starts on the card, next to the edge swipe back', () => {
    const stop = installEdgeSwipeBack(window, { enabled: true })
    const back = document.createElement('button')
    back.setAttribute('data-back', '')
    const wentBack = vi.fn()
    back.onclick = wentBack
    host.before(back)
    render({ index: 1 })
    swipe([250, 100])
    settle(300)
    expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
    expect(wentBack).not.toHaveBeenCalled()
    stop()
    back.remove()
  })

  // In a right-to-left page the next card lies to the left: the mirror of every gesture above.
  describe('right to left', () => {
    it('a swipe to the right brings the next card in from the left', () => {
      document.documentElement.dir = 'rtl'
      render({ index: 1 })
      pointer('pointerdown', 100)
      pointer('pointermove', 250)
      expect(preview()?.textContent).toBe('Adjacent 1')
      expect(preview()?.style.transform).toContain('-100%')
      pointer('pointerup', 250)
      settle()
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith(1)
    })

    it('a swipe to the left goes back to the previous card', () => {
      document.documentElement.dir = 'rtl'
      render({ index: 1 })
      pointer('pointerdown', 250)
      pointer('pointermove', 100)
      expect(preview()?.textContent).toBe('Adjacent -1')
      pointer('pointerup', 100)
      settle()
      expect(onNavigate).toHaveBeenCalledExactlyOnceWith(-1)
    })
  })
})
