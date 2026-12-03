import { requiredTestValue } from '../test-required.ts'
import { IntersectionObserverFixture } from '../browser.test-util.ts'
// @vitest-environment happy-dom
import { describe, expect, it, vi } from 'vite-plus/test'
import { autoplayClip, autoplayMuted } from './media-core.ts'

// Some browsers autoplay only a video that carries the muted *attribute*; React sets the
// property alone, and the catalogue loops sat on their first frame.
describe('autoplayMuted', () => {
  it('sets the muted attribute and starts playback, swallowing a refusal', async () => {
    const el = Object.assign(document.createElement('video'), {
      muted: false,
      defaultMuted: false,
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v
      },
      play: vi.fn(() => Promise.reject(new Error('NotAllowedError'))),
    })
    autoplayMuted(el)
    expect(el.muted).toBe(true)
    expect(el.defaultMuted).toBe(true)
    expect(el.attrs.muted).toBe('')
    expect(el.play).toHaveBeenCalled()
    await Promise.resolve()
  })
  it('ignores the unmount call', () => {
    expect(() => autoplayMuted(null)).not.toThrow()
  })
})

// A clip plays while it is on screen: one scrolled away is paused, and started again when it is back.
describe('autoplayClip', () => {
  it('pauses a clip out of view and plays it again in view, and stops watching it on unmount', () => {
    const seen = new Set<Element>()
    let observer: IntersectionObserverFixture | undefined
    vi.stubGlobal(
      'IntersectionObserver',
      class extends IntersectionObserverFixture {
        constructor(callback: IntersectionObserverCallback) { super(callback); observer = this }
        override observe(el: Element) { super.observe(el); seen.add(el) }
        override unobserve(el: Element) { super.unobserve(el); seen.delete(el) }
      },
    )
    const el = Object.assign(document.createElement('video'), {
      muted: false,
      attrs: {} as Record<string, string>,
      setAttribute(k: string, v: string) {
        this.attrs[k] = v
      },
      play: vi.fn(() => Promise.resolve()),
      pause: vi.fn(),
    })
    const stop = autoplayClip(el)
    expect(el.play).toHaveBeenCalledTimes(1)
    expect(seen.has(el)).toBe(true)
    requiredTestValue(observer).cb([{ target: el, isIntersecting: false }])
    expect(el.pause).toHaveBeenCalledTimes(1)
    requiredTestValue(observer).cb([{ target: el, isIntersecting: true }])
    expect(el.play).toHaveBeenCalledTimes(2)
    requiredTestValue(stop)()
    expect(seen.has(el)).toBe(false)
    vi.unstubAllGlobals()
  })
})
