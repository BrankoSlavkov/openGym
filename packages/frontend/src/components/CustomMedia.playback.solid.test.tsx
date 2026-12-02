/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../lib/media-store.ts'
import type { Exercise, CustomExercise, MediaRef } from '../lib/domain-types.ts'

let host: HTMLDivElement
let root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  _setMediaStore(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})
import { IntersectionObserverFixture, mediaQueryFixture } from '../browser.test-util.ts'
import { DEF, useStore } from '../store/useStore.ts'
import Media from './Media.solid.tsx'
const setDisplay = (gifSize: 'off' | 'mini' | 'full', workoutView: 'list' | 'cards' = 'cards') =>
  useStore.setState((s) => ({ S: { ...s.S, gifSize, workoutView } }))

const H = (c: string) => c.repeat(64)
const MAIN = H('a'),
  POSTER = H('b')
const still = { hash: POSTER, mime: 'image/webp', size: 3, width: 48, height: 36 }
const image: MediaRef = {
  kind: 'image',
  hash: MAIN,
  mime: 'image/webp',
  size: 3,
  width: 80,
  height: 60,
  poster: still,
  at: 1,
}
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
const custom = (over: Partial<CustomExercise> & { img?: string; gif?: string } = {}): CustomExercise => ({
  id: 'c1',
  n: 'sandbag carry',
  bp: 'back',
  custom: true,
  ...over,
})

// Object URLs the store hands out, by file, so a test can tell which file an element shows.
let media: ReturnType<typeof createMediaStore>, made: string[]
const settle = async () => {
  for (let i = 0; i < 6; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}
const mountCustom = async (ex: Exercise, props = {}) => {
  interact(() => root.render(() => <Media ex={ex} {...props} />))
  await settle()
}
async function holding(...hashes: string[]) {
  for (const h of hashes) await media.put(h, new Blob(['x']), { mime: 'image/webp', pending: false })
}

function observeVisibility() {
  let notify: ((isIntersecting: boolean) => void) | undefined
  vi.stubGlobal(
    'IntersectionObserver',
    class extends IntersectionObserverFixture {
      constructor(callback: IntersectionObserverCallback, options?: IntersectionObserverInit) {
        super(callback, options)
        notify = (isIntersecting) => this.cb([{ isIntersecting }])
      }
    },
  )
  return (isIntersecting: boolean) => requiredTestValue(notify)(isIntersecting)
}

describe('Media — a custom exercise', () => {
  let play: MockInstance<HTMLMediaElement['play']>
  let pause: MockInstance<HTMLMediaElement['pause']>
  beforeEach(() => {
    useStore.setState({ S: structuredClone(DEF), user: null, config: null })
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
    play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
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
    expect(play).toHaveBeenCalled()
    expect($(host, '.gifhint').textContent).toContain('tap to pause')
  })

  it("does not play by itself in the workout's list layout, nor under reduced motion", async () => {
    await holding(MAIN, POSTER)
    setDisplay('full', 'list')
    await mountCustom(custom({ media: clip(8) }), { minimizable: true })
    expect(play).not.toHaveBeenCalled()
    expect($(host, '.gifhint').textContent).toContain('tap to play')
    interact(() => root.render(() => <div />))
    setDisplay('full')
    vi.stubGlobal('matchMedia', (q: string) => mediaQueryFixture(q.includes('reduce'), q))
    await mountCustom(custom({ media: clip(8) }))
    expect(play).not.toHaveBeenCalled()
    interact(() => {
      $(host, '.exmedia').click()
    })
    await settle()
    expect(play).toHaveBeenCalled()
  })

  it('plays only while it can be seen: a card off screen stops, and a loop starts again on its return', async () => {
    const setVisible = observeVisibility()
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(8) }))
    const plays = () => play.mock.calls.length
    const before = plays()
    expect(before).toBeGreaterThan(0)
    await interactAsync(() => setVisible(false))
    expect(pause).toHaveBeenCalled()
    await interactAsync(() => setVisible(true))
    expect(plays()).toBeGreaterThan(before)
  })

  // QA, v1.3.9: reopened within the half-minute its file stays cached, the sheet was still sliding
  // in when the file was there. The observer's first answer (off screen) paused the play() just
  // started, the AbortError that followed was taken for a refusal, and the clip never started.
  it('a play() cut short by its own pause (the sheet still sliding in) plays once the box is on screen', async () => {
    const setVisible = observeVisibility()
    let reject: ((arg0: Error & { name: string }) => void) | null = null
    play.mockImplementation(
      () =>
        new Promise<void>((_, rej) => {
          reject = rej
        }),
    )
    pause.mockImplementation(() => {
      reject?.(
        Object.assign(new Error('The play() request was interrupted by a call to pause().'), { name: 'AbortError' }),
      )
    })
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(10) }))
    expect(play).toHaveBeenCalledTimes(1)
    await interactAsync(() => setVisible(false))
    await settle()
    expect(pause).toHaveBeenCalled()
    play.mockClear().mockResolvedValue(undefined)
    await interactAsync(() => setVisible(true))
    await settle()
    expect(play).toHaveBeenCalledTimes(1)
    expect($(host, '.gifhint').textContent).toContain('tap to pause')
  })

  it('a short clip the browser refuses to start unasked waits for a tap', async () => {
    const setVisible = observeVisibility()
    play.mockRejectedValue(Object.assign(new Error('no gesture'), { name: 'NotAllowedError' }))
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(10) }))
    expect(play).toHaveBeenCalledTimes(1)
    await interactAsync(() => setVisible(true))
    await settle()
    expect(play).toHaveBeenCalledTimes(1)
    expect($(host, '.gifhint').textContent).toContain('tap to play')
    play.mockClear().mockResolvedValue(undefined)
    interact(() => {
      $(host, '.exmedia').click()
    })
    await settle()
    expect(play).toHaveBeenCalledTimes(1)
  })

  it('a long video waits for a tap, then plays with sound and its own controls', async () => {
    await holding(MAIN, POSTER)
    await mountCustom(custom({ media: clip(45) }))
    let v = host.querySelector<HTMLVideoElement>('.exmedia video')
    expect(requiredTestValue(v).hasAttribute('controls')).toBe(false)
    expect(requiredTestValue(v).loop).toBe(false)
    expect(play).not.toHaveBeenCalled()
    interact(() => {
      $(host, '.exmedia').click()
    })
    await settle()
    v = host.querySelector<HTMLVideoElement>('.exmedia video')
    expect(requiredTestValue(v).hasAttribute('controls')).toBe(true)
    expect(requiredTestValue(v).muted).toBe(false)
    expect(play).toHaveBeenCalled()
  })

  it("follows gifSize in the workout: nothing when 'off', the mini box when 'mini'", async () => {
    await holding(MAIN, POSTER)
    setDisplay('off')
    await mountCustom(custom({ media: image, url: 'https://youtu.be/x' }), { minimizable: true })
    expect(host.querySelector('.exmedia,.exlink-card')).toBeNull()
    setDisplay('mini')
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
    expect(host.querySelector('.exmedia,.exlink-card')).toBeNull()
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
