/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A big video is made smaller on the device before it is kept (lib/video-shrink.js): the picker
// hands the ingest the smaller clip, shows how far it got, and says so when even that is too big.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const h = vi.hoisted(() => ({
  toast: vi.fn<import('../store/useUI.ts').UIState['toast']>(),
  seen: [] as Blob[],
  tooBig: false,
  pauseShrink: null as null | Promise<void>,
}))
vi.mock('../lib/media-ingest.ts', () => ({
  ingestMediaFile: async (file: Blob) => {
    h.seen.push(file)
    if (h.tooBig) throw Object.assign(new Error('too-large'), { code: 'too-large', mb: 100 })
    return { blobs: [], warnings: [], media: { kind: 'video', hash: 'h' } }
  },
}))
vi.mock('../lib/video-shrink.ts', () => ({
  shouldShrink: (f: { size: number }) => f.size > 10,
  shrinkVideo: async (f: Blob, { onProgress }: { onProgress: (fraction: number) => void }) => {
    onProgress(0.5)
    await h.pauseShrink
    return Object.assign(new Blob([new Uint8Array(5)], { type: 'video/mp4' }), { small: true })
  },
}))
vi.mock('../lib/media-store.ts', () => ({
  mediaStore: { ready: async () => {}, persistent: true, put: async () => {} },
}))
vi.mock('../store/useUI.ts', () => {
  const useUI = (sel: (state: { toast: typeof h.toast }) => unknown) => sel({ toast: h.toast })
  useUI.getState = () => ({ toast: h.toast })
  return { useUI }
})

import CustomMediaField from './CustomMediaField.solid.tsx'
import { busyText, mediaErrorText } from './media-picker-core.ts'

const video = (size: number) => new File([new Uint8Array(size)], 'a.mp4', { type: 'video/mp4' })

let host: HTMLDivElement
let root: TestRoot
const onChange = vi.fn()
function pick(file: File) {
  const input = host.querySelector('input[type="file"]')
  if (!input) throw new Error('No file input')
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  interact(() => input.dispatchEvent(new Event('change', { bubbles: true })))
}
const addButton = () => host.querySelector<HTMLButtonElement>('.cmf-act button')

beforeEach(() => {
  h.toast.mockReset()
  onChange.mockReset()
  h.seen = []
  h.tooBig = false
  h.pauseShrink = null
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <CustomMediaField media={null} url="" onChange={onChange} />))
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('a big video', () => {
  it('goes to the ingest shrunk, with the percent on the busy button', async () => {
    let finishShrink: () => void = () => {}
    h.pauseShrink = new Promise<void>((resolve) => {
      finishShrink = resolve
    })
    pick(video(50))
    await vi.waitFor(() => expect(addButton()?.textContent?.trim()).toBe('Shrinking the video… 50%'))
    expect(addButton()?.disabled).toBe(true)
    finishShrink()
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith({ media: { kind: 'video', hash: 'h' } }))
    expect(h.seen[0]).toMatchObject({ small: true })
    expect(busyText(0.5)).toBe('Shrinking the video… 50%')
    expect(busyText(null)).toBe('Loading…')
    await vi.waitFor(() => expect(addButton()?.textContent?.trim()).toBe('Add'))
  })

  it('a small one is taken as it is', async () => {
    const f = video(5)
    pick(f)
    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    expect(h.seen[0]).toBe(f)
  })

  it('still too big after shrinking: says a shorter clip will fit', async () => {
    h.tooBig = true
    pick(video(500))
    await vi.waitFor(() =>
      expect(h.toast).toHaveBeenCalledWith(
        'That video is still too big after squeezing it. Max 100 MB, so a shorter clip will fit.',
      ),
    )
    expect(onChange).not.toHaveBeenCalled()
    expect(mediaErrorText({ code: 'too-large', mb: 2 })).toBe('That file is too big. Max 2 MB.')
  })
})
