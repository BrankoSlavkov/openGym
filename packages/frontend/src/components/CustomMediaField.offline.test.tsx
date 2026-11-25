// @vitest-environment happy-dom
// The photo and video ingest is split off and loads on first use. Offline, before the worker had
// ever cached it, that load failed and the toast said "This browser cannot read that file." about
// a perfectly good photo; the next pick, back online, has to try the load again.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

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

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root, picker: ReturnType<typeof useMediaPicker>
function Probe() {
  picker = useMediaPicker()
  return null
}

beforeEach(() => {
  h.offline = true
  h.toast.mockReset()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(<Probe />))
})
afterEach(() => {
  void act(() => root.render(null))
  host.remove()
})

// In order: once the second test loads the ingest it stays loaded, so the first could not be offline after it.
describe('picking a photo with the ingest not loaded', { shuffle: false }, () => {
  it('says the device is offline, not that the file is bad', async () => {
    let out: Awaited<ReturnType<typeof picker.pick>> | undefined
    await act(async () => {
      out = await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    expect(out).toBeNull()
    expect(h.toast).toHaveBeenCalledWith('You’re offline. Try again once you’re back online.')
    expect(mediaErrorText({ code: 'offline' })).toBe('You’re offline. Try again once you’re back online.')
  })

  it('loads it on the next pick once the network is back', async () => {
    await act(async () => {
      await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    h.offline = false
    let out: Awaited<ReturnType<typeof picker.pick>> | undefined
    await act(async () => {
      out = await picker.pick(new Blob(['x'], { type: 'image/jpeg' }))
    })
    expect(out).toEqual({ kind: 'image', hash: 'h' })
  })
})
