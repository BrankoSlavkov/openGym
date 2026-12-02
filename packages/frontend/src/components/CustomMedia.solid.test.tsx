/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { createSignal } from 'solid-js'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'
import { happyDOMControls } from '../browser.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../lib/media-store.ts'
import type { MediaRef } from '../lib/domain-types.ts'
import { MediaView } from './MediaView.solid.tsx'
import { LinkCard } from './LinkCard.solid.tsx'

let host: HTMLDivElement
let root: TestRoot
function mount(view: () => import('@solidjs/web').JSX.Element) {
  host = document.createElement('div')
  document.body.append(host)
  root = mountRoot(host)
  interact(() => root.render(view))
}
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  _setMediaStore(null)
  vi.restoreAllMocks()
})

it('only mounts the privacy-enhanced player after a tap and removes it on Close', () => {
  happyDOMControls().settings.disableIframePageLoading = true
  const open = vi.spyOn(window, 'open').mockReturnValue(null)
  const [url, setUrl] = createSignal('https://youtu.be/aoe123ABCDE')
  mount(() => <LinkCard url={url()} />)
  expect(host.querySelector('iframe,img,a')).toBeNull()
  expect(host.textContent).toContain('Plays from YouTube, and only once you tap')
  interact(() => requiredTestValue(host.querySelector('button')).click())
  const player = requiredTestValue(host.querySelector('iframe'))
  expect(player.getAttribute('src')).toBe('https://www.youtube-nocookie.com/embed/aoe123ABCDE?autoplay=1&playsinline=1')
  expect(player.getAttribute('referrerpolicy')).toBe('strict-origin-when-cross-origin')
  interact(() =>
    requiredTestValue(
      [...host.querySelectorAll('button')].find((b) => b.textContent === 'Open link · YouTube'),
    ).click(),
  )
  expect(open).toHaveBeenLastCalledWith('https://www.youtube.com/watch?v=aoe123ABCDE', '_blank', 'noopener,noreferrer')
  interact(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent === 'Close')).click())
  expect(host.querySelector('iframe')).toBeNull()
  interact(() => requiredTestValue(host.querySelector('button')).click())
  interact(() => setUrl('https://youtu.be/aoe123ABCDF'))
  expect(host.querySelector('iframe')).toBeNull()
  interact(() => setUrl('https://example.test/guide'))
  interact(() => requiredTestValue(host.querySelector('button')).click())
  expect(open).toHaveBeenLastCalledWith('https://example.test/guide', '_blank', 'noopener,noreferrer')
})

it('releases the old object URL on a file change and the current one when the view closes', async () => {
  const revoke = vi.fn<(url: string) => void>()
  const firstUrl = 'blob:fake/first'
  const secondUrl = 'blob:fake/second'
  const create = vi.fn<() => string>().mockReturnValueOnce(firstUrl).mockReturnValueOnce(secondUrl)
  const media = createMediaStore(memoryBackend(), {
    objectURL: { createObjectURL: create, revokeObjectURL: revoke },
    revokeDelayMs: 0,
  })
  _setMediaStore(media)
  const mime = 'image/webp'
  const first: MediaRef = { kind: 'image', hash: 'a'.repeat(64), size: 2, mime, width: 20, height: 20, at: 1 }
  const second = { ...first, hash: 'b'.repeat(64) }
  for (const file of [first, second]) await media.put(file.hash, new Blob(['ok'], { type: mime }), { mime })
  const [file, setFile] = createSignal<MediaRef | null>(first)
  mount(() => <MediaView m={file()} name="My photo" />)
  await interactAsync(() => vi.waitFor(() => expect(host.querySelector('img')?.src).toBe(firstUrl)))
  expect(host.querySelector('img')?.alt).toBe('My photo')
  interact(() => setFile(second))
  await interactAsync(() => vi.waitFor(() => expect(host.querySelector('img')?.src).toBe(secondUrl)))
  expect(revoke).toHaveBeenCalledWith(firstUrl)
  interact(() => setFile(null))
  expect(host.querySelector('img')).toBeNull()
  await vi.waitFor(() => expect(revoke).toHaveBeenLastCalledWith(secondUrl))
})
