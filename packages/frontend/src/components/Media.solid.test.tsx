/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid exercise picture (migration-plan.md, C2): the built-in animation, its size setting in the
// workout, a failed load handing over to the still and then the tile, the YouTube cards from the
// notes and a custom exercise's media, and the thumbnail's fallback tile.
// The React Media keeps its own tests (Media.test.tsx, Media.thumb.test.tsx).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import { happyDOMControls } from '../browser.test-util.ts'
import Media, { type MediaProps } from './Media.solid.tsx'
import Thumb from './Thumb.solid.tsx'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const EX = { id: 'bench', n: 'bench press', bp: 'chest', eq: 'barbell', gif: 'bench.gif', img: 'bench.jpg' }
const url = 'https://www.youtube.com/watch?v=aoe123ABCDE'

let host: HTMLDivElement, root: TestRoot
const setGif = (gifSize: unknown) =>
  useStore.setState((s) => ({ S: { ...s.S, gifSize: gifSize as ProfileState['gifSize'] } }))
const gifSize = () => useStore.getState().S.gifSize
beforeEach(() => {
  happyDOMControls().settings.disableIframePageLoading = true
  useStore.setState({ S: { ...structuredClone(DEF), gifSize: 'full' }, user: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const mount = (props: Partial<MediaProps>) => interact(() => root.render(() => <Media ex={EX} {...props} />))
const fail = (sel: string) => interact(() => $(host, sel).dispatchEvent(new Event('error')))

describe('Media (Solid) gifSize', () => {
  it('renders the full animation by default and toggles to mini in the workout, and back', () => {
    mount({ minimizable: true })
    expect(host.querySelector<HTMLImageElement>('.exmedia img')?.getAttribute('src')).toMatch(/bench\.gif$/)
    expect(host.querySelector('.exmedia.mini')).toBeNull()
    expect($(host, '.giftoggle').getAttribute('aria-label')).toBe('Bench Press: Minimize')
    interact(() => $(host, '.giftoggle').click())
    expect(gifSize()).toBe('mini')
    expect(host.querySelector('.exmedia.mini')).not.toBeNull()
    expect($(host, '.giftoggle').textContent).toBe('Expand')
    interact(() => $(host, '.giftoggle').click())
    expect(gifSize()).toBe('full')
  })

  it("renders nothing at all in the workout when gifSize is 'off'", () => {
    setGif('off')
    mount({ minimizable: true })
    expect(host.querySelector('.exmedia')).toBeNull()
    expect(host.querySelector('img')).toBeNull()
    expect(host.innerHTML).toBe('')
  })

  it("'off' only applies to the workout: the detail sheet (not minimizable) still shows media", () => {
    setGif('off')
    mount({})
    expect(host.querySelector('.exmedia img')).not.toBeNull()
  })

  it('treats a legacy or unknown value as full', () => {
    setGif('huge')
    mount({ minimizable: true })
    expect(host.querySelector('.exmedia img')).not.toBeNull()
    expect(host.querySelector('.exmedia.mini')).toBeNull()
  })

  it('compact shrinks it; an exercise without an animation draws nothing', () => {
    mount({ compact: true })
    expect(host.querySelector('.exmedia.compact')).not.toBeNull()
    interact(() => root.render(() => <Media ex={{ id: 'x', n: 'plank', bp: 'waist', eq: 'body weight' }} />))
    expect(host.innerHTML).toBe('')
  })
})

describe('Media (Solid) playing and failing', () => {
  it('a tap shows the still and another plays again', () => {
    mount({})
    expect($(host, '.gifhint').textContent).toBe('tap to pause')
    interact(() => $(host, '.exmedia').click())
    expect($(host, '.exmedia img').getAttribute('src')).toMatch(/bench\.jpg$/)
    expect($(host, '.gifhint').textContent).toBe('tap to play')
    interact(() => $(host, '.exmedia').click())
    expect($(host, '.exmedia img').getAttribute('src')).toMatch(/bench\.gif$/)
  })

  it('an animation that will not load shows the still, then the tile, and a tap tries again', () => {
    mount({})
    fail('.exmedia img')
    expect($(host, '.exmedia img').getAttribute('src')).toMatch(/bench\.jpg$/)
    expect(host.querySelector('.gifhint')).toBeNull()
    fail('.exmedia img')
    expect(host.querySelector('.exmedia img')).toBeNull()
    expect(host.querySelector('.exmedia.broken .exmedia-x')).not.toBeNull()
    interact(() => $(host, '.exmedia').click())
    expect($(host, '.exmedia img').getAttribute('src')).toMatch(/bench\.gif$/)
    expect(host.querySelector('.exmedia.broken')).toBeNull()
  })
})

describe('Media (Solid) cards and custom media', () => {
  it('a YouTube link in the notes is a card under the picture, gone when media is off in the workout', () => {
    mount({ notes: 'Exercise demo: ' + url, minimizable: true })
    expect(host.querySelectorAll('.youtube-video')).toHaveLength(1)
    expect($(host, '.youtube-video .exlink-sub').textContent).toBe('Plays from YouTube, and only once you tap')
    interact(() => $(host, '.youtube-video button').click())
    expect(host.querySelector('iframe')).not.toBeNull()
    interact(() => setGif('off'))
    expect(host.querySelector('.youtube-video')).toBeNull()
    expect(host.querySelector('iframe')).toBeNull()
  })

  it('does not duplicate a custom exercise link also present in its notes', () => {
    mount({ ex: { id: 'c-demo', custom: true, n: 'Demo', url, bp: 'chest', eq: 'barbell' }, notes: url })
    expect(host.querySelectorAll('.youtube-video')).toHaveLength(1)
    expect(host.querySelector('.exmedia img[src*="bench"]')).toBeNull()
  })
})

describe('Thumb (Solid)', () => {
  const draw = (ex: Parameters<typeof Thumb>[0]['ex']) => interact(() => root.render(() => <Thumb ex={ex} />))

  it('shows the still, and the neutral tile once it fails to load', () => {
    draw({ id: 'a', img: 'a.jpg' })
    expect($(host, 'img.thumb').getAttribute('src')).toMatch(/a\.jpg$/)
    fail('img.thumb')
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector('.thumb.thumb-x')).not.toBeNull()
  })

  it('another exercise in the same place tries its own still', () => {
    const [ex, setEx] = createSignal<{ id: string; img: string }>({ id: 'a', img: 'a.jpg' })
    interact(() => root.render(() => <Thumb ex={ex()} />))
    fail('img')
    expect(host.querySelector('img')).toBeNull()
    interact(() => setEx({ id: 'b', img: 'b.jpg' }))
    expect($(host, 'img.thumb').getAttribute('src')).toMatch(/b\.jpg$/)
  })

  it('an exercise without media has the tile from the start', () => {
    draw({ id: 'c' })
    expect(host.querySelector('.thumb-x')).not.toBeNull()
  })
})
