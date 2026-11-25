// @vitest-environment happy-dom
// createAutoMore: the "Show more" button loads the next page as it comes near the screen, like
// useAutoMore (auto-more.test.tsx). happy-dom has no IntersectionObserver, so a fake one stands in.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, flush } from 'solid-js'
import { IntersectionObserverFixture } from '../browser.test-util.ts'
import { createAutoMore } from './create-auto-more.ts'

const observers: FakeObserver[] = []
class FakeObserver extends IntersectionObserverFixture {
  disconnected = false
  constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
    super(callback, options)
    observers.push(this)
  }
  override disconnect() {
    this.disconnected = true
    super.disconnect()
  }
}
const comeIntoView = () =>
  observers.forEach(
    (o) => !o.disconnected && o.els.size && o.cb([...o.els].map((target) => ({ target, isIntersecting: true }))),
  )

beforeEach(() => {
  observers.length = 0
  vi.stubGlobal('IntersectionObserver', FakeObserver)
})
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createAutoMore', () => {
  it('calls onMore as the button comes near, about a screen ahead', () => {
    const onMore = vi.fn()
    const dispose = createRoot((d) => {
      const ref = createAutoMore(onMore)
      ref(document.createElement('button'))
      return d
    })
    flush()
    expect(observers).toHaveLength(1)
    expect(observers[0]!.rootMargin).toBe('0px 0px 100% 0px')
    comeIntoView()
    comeIntoView()
    expect(onMore).toHaveBeenCalledTimes(2)
    dispose()
  })

  it('a button out of view does nothing', () => {
    const onMore = vi.fn()
    const dispose = createRoot((d) => {
      createAutoMore(onMore)(document.createElement('button'))
      return d
    })
    flush()
    observers[0]!.cb([{ isIntersecting: false }])
    expect(onMore).not.toHaveBeenCalled()
    dispose()
  })

  it('a new button replaces the old one, and the owner going away stops the watch', () => {
    const onMore = vi.fn()
    let ref!: (el: Element) => void
    const dispose = createRoot((d) => {
      ref = createAutoMore(onMore)
      return d
    })
    flush()
    ref(document.createElement('button'))
    ref(document.createElement('button'))
    expect(observers).toHaveLength(2)
    expect(observers[0]!.disconnected).toBe(true)
    expect(observers[1]!.disconnected).toBe(false)
    dispose()
    expect(observers[1]!.disconnected).toBe(true)
    comeIntoView()
    expect(onMore).not.toHaveBeenCalled()
  })

  it('without IntersectionObserver the button is the way on, and nothing breaks', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const onMore = vi.fn()
    const dispose = createRoot((d) => {
      createAutoMore(onMore)(document.createElement('button'))
      return d
    })
    flush()
    expect(observers).toHaveLength(0)
    dispose()
  })
})
