import { IntersectionObserverFixture, mediaQueryFixture, happyDOMControls } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Media, { Thumb, type ThumbExercise, type MediaProps } from './Media.tsx'
import { createMediaStore, memoryBackend, _setMediaStore, type StoredMedia } from '../lib/media-store.ts'
import { $ } from '../test-dom.test-util.ts'
import type { AppState, Exercise, CustomExercise, MediaRef } from '../lib/domain-types.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => {
  const state = { S: { gifSize: 'full' } as AppState ,
snapshot: () => ({
    S: state.S,
    update: (mut: (arg0: AppState) => void) => {
      const next = structuredClone(state.S)
      mut(next)
      state.S = next
    },
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector: (state: ReturnType<typeof mocks.snapshot>) => unknown) => selector(mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})

const EX = { id: 'bench', n: 'bench press', bp: 'chest', eq: 'barbell', gif: 'bench.gif', img: 'bench.jpg' }

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  happyDOMControls().settings.disableIframePageLoading = true
  mocks.S = { gifSize: 'full' }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = (props: Partial<MediaProps>) => interact(() => root.render(<Media ex={EX} {...props} />))

describe('inline YouTube', () => {
  const url = 'https://www.youtube.com/watch?v=99QhMQoxmOk'
  it('waits for a tap, embeds a validated video, provides an external fallback and closes', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    void mount({ notes: 'Exercise demo: ' + url })
    expect(host.querySelector('iframe')).toBeNull()
    expect(host.querySelector<HTMLImageElement>('img[src*="youtube"]')).toBeNull()
    void interact(() => $<HTMLButtonElement>(host, '.youtube-video button').click())
    expect($(host, 'iframe').src).toBe(
      'https://www.youtube-nocookie.com/embed/99QhMQoxmOk?autoplay=1&playsinline=1',
    )
    expect($(host, 'iframe').title).toContain('YouTube')
    void interact(() => host.querySelectorAll<HTMLButtonElement>('.youtube-actions button')[1].click())
    expect(open).toHaveBeenCalledWith(url, '_blank', 'noopener,noreferrer')
    void interact(() => $<HTMLButtonElement>(host, '.youtube-actions button').click())
    expect(host.querySelector('iframe')).toBeNull()
    open.mockRestore()
  })
  it('says on the card that the video comes from YouTube, and only after the tap', () => {
    void mount({ notes: url })
    expect($(host, '.youtube-video .exlink-sub').textContent).toBe(
      'Plays from YouTube, and only once you tap',
    )
  })
  it('does not duplicate a custom exercise link also present in its notes', () => {
    void mount({ ex: { id: 'c-demo', custom: true, n: 'Demo', url, bp: 'chest', eq: 'barbell' }, notes: url })
    expect(host.querySelectorAll<HTMLElement>('.youtube-video')).toHaveLength(1)
  })
  it('unmounts players when media is switched off and resets when the video changes', () => {
    void mount({ notes: url, minimizable: true })
    void interact(() => $<HTMLButtonElement>(host, '.youtube-video button').click())
    mocks.S.gifSize = 'off'
    void mount({ notes: url, minimizable: true })
    expect(host.querySelector('iframe')).toBeNull()
    mocks.S.gifSize = 'full'
    void mount({ notes: 'https://youtu.be/ek9I3ORMU3g', minimizable: true })
    expect(host.querySelector('iframe')).toBeNull()
  })
})

describe('Media gifSize', () => {
  it('renders the full animation by default and toggles to mini in the workout', () => {
    void mount({ minimizable: true })
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeFalsy()
    interact(() => {
      $(host, '.giftoggle').click()
    })
    expect(mocks.S.gifSize).toBe('mini')
    void mount({ minimizable: true })
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeTruthy()
  })

  it("renders nothing at all in the workout when gifSize is 'off'", () => {
    mocks.S = { gifSize: 'off' }
    void mount({ minimizable: true })
    expect(host.querySelector<HTMLElement>('.exmedia')).toBeFalsy()
    expect(host.querySelector('img')).toBeFalsy()
    expect(host.innerHTML).toBe('')
  })

  it("'off' only applies to the workout — the detail sheet (not minimizable) still shows media", () => {
    mocks.S = { gifSize: 'off' }
    void mount({})
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
  })

  it('treats a legacy/unknown value as full', () => {
    mocks.S = { gifSize: 'huge' } as unknown as AppState
    void mount({ minimizable: true })
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeFalsy()
  })
})

/* ---------------------------------------------------------------- custom exercises -------- */

const H = (c: string) => c.repeat(64)
const MAIN = H('a'),
  POSTER = H('b')
const still = { hash: POSTER, mime: 'image/webp', size: 3, width: 48, height: 36 }
const image: MediaRef = { kind: 'image', hash: MAIN, mime: 'image/webp', size: 3, width: 80, height: 60, poster: still, at: 1 }
const anim: MediaRef = { ...image, kind: 'gif', mime: 'image/gif', dur: 1.2 }
const clip = (dur: number, over: Partial<MediaRef> = {}): MediaRef => ({
  kind: 'video',
  hash: MAIN,
  mime: 'video/mp4',
  size: 3,
  width: 64,
  height: 36,
  dur,
  codec: 'avc1',
  poster: still,
  at: 1,
  ...over,
})
const custom = (over: Partial<CustomExercise> & { img?: string; gif?: string } = {}): CustomExercise => ({ id: 'c1', n: 'sandbag carry', bp: 'back', custom: true, ...over })

// Object URLs the store hands out, by file, so a test can tell which file an element shows.
let media: ReturnType<typeof createMediaStore>, made: string[]
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
const mountCustom = async (ex: Exercise, props = {}) => {
  void interact(() => root.render(<Media ex={ex} {...props} />))
  await settle()
}
async function holding(...hashes: string[]) {
  for (const h of hashes)
    await media.put(h, new Blob(['x']), { mime: h === MAIN ? 'image/webp' : 'image/webp', pending: false })
}

describe('Media — a custom exercise', () => {
  beforeEach(() => {
    happyDOMControls().settings.disableIframePageLoading = true
    made = []
    media = createMediaStore(memoryBackend(), {
      objectURL: {
        createObjectURL: (_b) => {
          const u = 'blob:t/' + made.length
          made.push(u)
          return u
        },
        revokeObjectURL: () => {},
      },
      canPlayType: () => '',
    })
    _setMediaStore(media)
    HTMLMediaElement.prototype.play = vi.fn(function () {
      return Promise.resolve()
    })
    HTMLMediaElement.prototype.pause = vi.fn()
  })
  afterEach(() => {
    _setMediaStore(null)
    Reflect.deleteProperty(window, 'matchMedia')
  })

  it('shows its photo from the local store, never a dataset path', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: image, img: 'fork.jpg', gif: 'fork.gif' }))
    const img = host.querySelector<HTMLImageElement>('.exmedia img')
    expect(requiredTestValue(img).getAttribute('src')).toMatch(/^blob:t\//)
    expect(host.innerHTML).not.toContain('fork.')
  })

  it('a GIF animates, and a tap switches to its still and back', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: anim }))
    const src = () => $<HTMLImageElement>(host, '.exmedia img').getAttribute('src')
    const animated = src()
    expect($(host, '.gifhint').textContent).toContain('tap to pause')
    interact(() => {
      $(host, '.exmedia').click()
    })
    expect(src()).not.toBe(animated)
    expect($(host, '.gifhint').textContent).toContain('tap to play')
    interact(() => {
      $(host, '.exmedia').click()
    })
    expect(src()).toBe(animated)
  })

  it('a short video loops muted and inline, and plays by itself', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(8) }))
    const v = host.querySelector<HTMLVideoElement>('.exmedia video')
    expect(v).toBeTruthy()
    expect(requiredTestValue(v).muted).toBe(true)
    expect(requiredTestValue(v).hasAttribute('muted')).toBe(true)
    expect(requiredTestValue(v).loop).toBe(true)
    expect(requiredTestValue(v).hasAttribute('playsinline')).toBe(true)
    expect(requiredTestValue(v).hasAttribute('controls')).toBe(false)
    expect(requiredTestValue(v).getAttribute('poster')).toMatch(/^blob:t\//)
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
    expect($(host, '.gifhint').textContent).toContain('tap to pause')
  })

  it("does not play by itself in the workout's list layout, nor under reduced motion", async () => {
    await holding(MAIN, POSTER)
    mocks.S = { gifSize: 'full', workoutView: 'list' }
    await mountCustom(custom({ media: clip(8) }), { minimizable: true })
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    expect($(host, '.gifhint').textContent).toContain('tap to play')
    void interact(() => root.render(<div />))
    mocks.S = { gifSize: 'full' }
    window.matchMedia = (q) => mediaQueryFixture(q.includes('reduce'), q)
    await mountCustom(custom({ media: clip(8) }))
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    interact(() => {
      $(host, '.exmedia').click()
    })
    await settle()
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  })

  it('plays only while it can be seen: a card off screen stops, and a loop starts again on its return', async () => {
    const observers: { cb: (entries: { isIntersecting: boolean }[]) => void }[] = []
    const IO = globalThis.IntersectionObserver
    globalThis["IntersectionObserver"] = class extends IntersectionObserverFixture {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options)
        observers.push(this)
      }
    }
    try {
      await holding(MAIN, POSTER)
      await mountCustom(custom({ media: clip(8) }))
      const plays = () => vi.mocked(HTMLMediaElement.prototype.play).mock.calls.length
      const before = plays()
      expect(before).toBeGreaterThan(0)
      await interactAsync(async () => {
        requiredTestValue(observers.at(-1)).cb([{ isIntersecting: false }])
      })
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
      await interactAsync(async () => {
        requiredTestValue(observers.at(-1)).cb([{ isIntersecting: true }])
      })
      expect(plays()).toBeGreaterThan(before)
    } finally {
      globalThis["IntersectionObserver"] = IO
    }
  })

  // QA, v1.3.9: reopened within the half-minute its file stays cached, the sheet was still sliding
  // in when the file was there. The observer's first answer (off screen) paused the play() just
  // started, the AbortError that followed was taken for a refusal, and the clip never started.
  it('a play() cut short by its own pause (the sheet still sliding in) plays once the box is on screen', async () => {
    const observers: { cb: (entries: { isIntersecting: boolean }[]) => void }[] = []
    const IO = globalThis.IntersectionObserver
    globalThis["IntersectionObserver"] = class extends IntersectionObserverFixture {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options)
        observers.push(this)
      }
    }
    let reject: ((arg0: Error&{ name: string }) => void)|null = null
    HTMLMediaElement.prototype.play = vi.fn(function () {
      return new Promise<void>((res, rej) => {
        reject = rej
      })
    })
    HTMLMediaElement.prototype.pause = vi.fn(function () {
      reject?.(
        Object.assign(new Error('The play() request was interrupted by a call to pause().'), { name: 'AbortError' }),
      )
    })
    try {
      await holding(MAIN, POSTER)
      await mountCustom(custom({ media: clip(10) }))
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
      await interactAsync(async () => {
        requiredTestValue(observers.at(-1)).cb([{ isIntersecting: false }])
      })
      await settle()
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.pause).toHaveBeenCalled()
      HTMLMediaElement.prototype.play = vi.fn(function () {
        return Promise.resolve()
      })
      await interactAsync(async () => {
        requiredTestValue(observers.at(-1)).cb([{ isIntersecting: true }])
      })
      await settle()
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
      expect($(host, '.gifhint').textContent).toContain('tap to pause')
    } finally {
      globalThis["IntersectionObserver"] = IO
    }
  })

  it('a short clip the browser refuses to start unasked waits for a tap', async () => {
    const observers: { cb: (entries: { isIntersecting: boolean }[]) => void }[] = []
    const IO = globalThis.IntersectionObserver
    globalThis["IntersectionObserver"] = class extends IntersectionObserverFixture {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options)
        observers.push(this)
      }
    }
    HTMLMediaElement.prototype.play = vi.fn(function () {
      return Promise.reject(Object.assign(new Error('no gesture'), { name: 'NotAllowedError' }))
    })
    try {
      await holding(MAIN, POSTER)
      await mountCustom(custom({ media: clip(10) }))
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
      await interactAsync(async () => {
        requiredTestValue(observers.at(-1)).cb([{ isIntersecting: true }])
      })
      await settle()
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
      expect($(host, '.gifhint').textContent).toContain('tap to play')
      HTMLMediaElement.prototype.play = vi.fn(function () {
        return Promise.resolve()
      })
      interact(() => {
        $(host, '.exmedia').click()
      })
      await settle()
      // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
      expect(HTMLMediaElement.prototype.play).toHaveBeenCalledTimes(1)
    } finally {
      globalThis["IntersectionObserver"] = IO
    }
  })

  it('a long video waits for a tap, then plays with sound and its own controls', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(45) }))
    let v = host.querySelector<HTMLVideoElement>('.exmedia video')
    expect(requiredTestValue(v).hasAttribute('controls')).toBe(false)
    expect(requiredTestValue(v).loop).toBe(false)
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).not.toHaveBeenCalled()
    interact(() => {
      $(host, '.exmedia').click()
    })
    await settle()
    v = host.querySelector<HTMLVideoElement>('.exmedia video')
    expect(requiredTestValue(v).hasAttribute('controls')).toBe(true)
    expect(requiredTestValue(v).muted).toBe(false)
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled()
  })

  it("follows gifSize in the workout: nothing when 'off', the mini box when 'mini'", async () => {
    await holding(MAIN, POSTER)
    mocks.S = { gifSize: 'off' }
    await mountCustom(custom({ media: image, url: 'https://youtu.be/x' }), { minimizable: true })
    expect(host.innerHTML).toBe('')
    mocks.S = { gifSize: 'mini' }
    await mountCustom(custom({ media: image, url: 'https://youtu.be/x' }), { minimizable: true })
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.exlink-card')).toBeNull() // the card waits for the full size
  })

  it('a link alone is a card that opens it without an opener or a referrer — no img, no iframe, nothing fetched', async () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)
    await mountCustom(custom({ url: 'youtube.com/watch?v=abc' }))
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('iframe')).toBeNull()
    expect(host.querySelector<HTMLElement>('a[href]')).toBeNull()
    const card = host.querySelector<HTMLButtonElement>('button.exlink-card')
    expect(requiredTestValue(card).textContent).toContain('Watch video')
    expect(requiredTestValue(card).textContent).toContain('youtube.com')
    interact(() => {
      requiredTestValue(card).click()
    })
    expect(open).toHaveBeenCalledWith('https://youtube.com/watch?v=abc', '_blank', 'noopener,noreferrer')
    open.mockRestore()
  })

  it('a link that is not a web address renders nothing and opens nothing', async () => {
    await mountCustom(custom({ url: 'javascript:alert(1)' }))
    expect(host.innerHTML).toBe('')
  })

  it('a photo and a link: the card sits under the picture, and says Open link for a guide', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: image, url: 'https://exrx.net/guide' }))
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
    expect($(host, '.exlink-card').textContent).toContain('Open link')
  })

  it('a file that is not here, with no server to ask, shows the tile', async () => {
    await mountCustom(custom({ media: image }))
    expect(host.querySelector<HTMLElement>('.exmedia.broken .exmedia-x')).toBeTruthy()
    expect(host.querySelector('img')).toBeNull()
  })
})

describe('Thumb — a custom exercise', () => {
  beforeEach(() => {
    happyDOMControls().settings.disableIframePageLoading = true
    made = []
    media = createMediaStore(memoryBackend(), {
      objectURL: { createObjectURL: () => 'blob:t/' + made.push('1'), revokeObjectURL: () => {} },
    })
    _setMediaStore(media)
  })
  afterEach(() => _setMediaStore(null))
  const mountThumb = async (ex: ThumbExercise) => {
    void interact(() => root.render(<Thumb ex={ex} />))
    await settle()
  }

  it('loads the poster and nothing else', async () => {
    const asked: Array<string> = []
    const url = media.url
    media.url = (h) => {
      asked.push(h)
      return url(h)
    }
    await holding(MAIN, POSTER)
    await mountThumb(custom({ media: clip(30) }))
    expect(host.querySelector<HTMLImageElement>('img.thumb')).toBeTruthy()
    expect(asked).toEqual([POSTER])
  })

  it('a video without a poster shows play; a link shows play for a video site and link otherwise; nothing shows the dumbbell', async () => {
    await mountThumb(custom({ media: clip(30, { poster: undefined }) }))
    expect(host.querySelector<HTMLElement>('.thumb-x [data-icon="play"]')).toBeTruthy()
    await mountThumb(custom({ url: 'https://vimeo.com/1' }))
    expect(host.querySelector<HTMLElement>('.thumb-x [data-icon="play"]')).toBeTruthy()
    await mountThumb(custom({ url: 'https://exrx.net/x' }))
    expect(host.querySelector<HTMLElement>('.thumb-x [data-icon="link"]')).toBeTruthy()
    await mountThumb(custom({}))
    expect(host.querySelector<HTMLElement>('.thumb-x [data-icon="dumbbell"]')).toBeTruthy()
  })

  it('a poster that is not here shows the tile while nothing can fetch it', async () => {
    await mountThumb(custom({ media: image }))
    expect(host.querySelector<HTMLElement>('.thumb-x')).toBeTruthy()
    expect(host.querySelector('img')).toBeNull()
  })
})
