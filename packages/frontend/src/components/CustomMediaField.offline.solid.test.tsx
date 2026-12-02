/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The photo and video ingest is split off and loads on first use. Offline, before the worker had
// ever cached it, that load failed and the toast said "This browser cannot read that file." about
// a perfectly good photo; the next pick, back online, has to try the load again.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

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

import CustomMediaField from './CustomMediaField.solid.tsx'
import { mediaErrorText } from './media-picker-core.ts'

let host: HTMLDivElement
let root: TestRoot
const onChange = vi.fn()
function pick(file: File) {
  const input = host.querySelector('input[type="file"]')
  if (!input) throw new Error('No file input')
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  interact(() => input.dispatchEvent(new Event('change', { bubbles: true })))
}
const photo = () => new File(['x'], 'photo.jpg', { type: 'image/jpeg' })

beforeEach(() => {
  h.offline = true
  h.toast.mockReset()
  onChange.mockReset()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <CustomMediaField media={null} url="" onChange={onChange} />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

// In order: once the second test loads the ingest it stays loaded, so the first could not be offline after it.
describe('picking a photo with the ingest not loaded', { shuffle: false }, () => {
  it('says the device is offline, not that the file is bad', async () => {
    pick(photo())
    await vi.waitFor(() => expect(h.toast).toHaveBeenCalledWith('You’re offline. Try again once you’re back online.'))
    expect(onChange).not.toHaveBeenCalled()
    expect(mediaErrorText({ code: 'offline' })).toBe('You’re offline. Try again once you’re back online.')
  })

  it('loads it on the next pick once the network is back', async () => {
    pick(photo())
    await vi.waitFor(() => expect(h.toast).toHaveBeenCalled())
    h.offline = false
    pick(photo())
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith({ media: { kind: 'image', hash: 'h' } }))
  })
})
