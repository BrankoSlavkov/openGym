/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../lib/media-store.ts'
import type { CustomExercise, MediaRef } from '../lib/domain-types.ts'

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
})
import Thumb, { type ThumbExercise } from './Thumb.solid.tsx'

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
async function holding(...hashes: string[]) {
  for (const h of hashes) await media.put(h, new Blob(['x']), { mime: 'image/webp', pending: false })
}

describe('Thumb — a custom exercise', () => {
  beforeEach(() => {
    made = []
    media = createMediaStore(memoryBackend(), {
      objectURL: { createObjectURL: () => 'blob:t/' + made.push('1'), revokeObjectURL: () => {} },
    })
    _setMediaStore(media)
  })
  const mountThumb = async (ex: ThumbExercise) => {
    interact(() => root.render(() => <Thumb ex={ex} />))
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
