// @vitest-environment happy-dom
// The photo and video ingest is split off and loads on first use. Offline, before the worker had
// ever cached it, that load failed and the toast said "This browser cannot read that file." about
// a perfectly good photo; the next pick, back online, has to try the load again.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


const h = vi.hoisted(() => ({ offline: true, toast: vi.fn<import('../store/useUI.ts').UIState['toast']>() }))
vi.mock('../lib/media-ingest.ts', () => {
  if (h.offline) throw new TypeError('Failed to fetch dynamically imported module')
  return { ingestMediaFile: async () => ({ blobs: [], warnings: [], media: { kind: 'image', hash: 'h' } }) }
})
vi.mock('../lib/media-store.ts', () => ({
  mediaStore: { ready: async () => {}, persistent: true, put: async () => {} },
}))
vi.mock('../store/useUI.ts', () => {
  const useUI = (sel: (state: { toast: typeof h.toast }) => unknown) => sel({ toast: h.toast })
  useUI.getState = () => ({ toast: h.toast })
  return { useUI }
})

const { useMediaPicker, mediaErrorText } = await import('./CustomMediaField.tsx')

let host: HTMLElementTagNameMap['div'], root: TestRoot, picker: ReturnType<typeof useMediaPicker>
function Probe() {
  picker = useMediaPicker()
  return null
}

beforeEach(() => {
  h.offline = true
  h.toast.mockReset()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  void interact(() => root.render(<Probe />))
})
afterEach(() => {
  void interact(() => root.render(null))
  host.remove()
})

// In order: once the second test loads the ingest it stays loaded, so the first could not be offline after it.
describe('picking a photo with the ingest not loaded', { shuffle: false }, () => {
  it('says the device is offline, not that the file is bad', async () => {
    let out: Awaited<ReturnType<typeof picker.pick>> | undefined
    await interactAsync(async () => {
      out = await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    expect(out).toBeNull()
    expect(h.toast).toHaveBeenCalledWith('You’re offline. Try again once you’re back online.')
    expect(mediaErrorText({ code: 'offline' })).toBe('You’re offline. Try again once you’re back online.')
  })

  it('loads it on the next pick once the network is back', async () => {
    await interactAsync(async () => {
      await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    h.offline = false
    let out: Awaited<ReturnType<typeof picker.pick>> | undefined
    await interactAsync(async () => {
      out = await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    expect(out).toEqual({ kind: 'image', hash: 'h' })
  })
})
