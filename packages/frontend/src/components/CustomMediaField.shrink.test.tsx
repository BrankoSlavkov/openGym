// @vitest-environment happy-dom
// A big video is made smaller on the device before it is kept (lib/video-shrink.js): the picker
// hands the ingest the smaller clip, shows how far it got, and says so when even that is too big.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const h = vi.hoisted(() => ({ toast: vi.fn<import('../store/useUI.ts').UIState['toast']>(), seen: [] as Blob[], tooBig: false, labels: [] }))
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
    await new Promise((r) => setTimeout(r, 5))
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

const { useMediaPicker, mediaErrorText, busyText } = await import('./CustomMediaField.tsx')

const video = (size: number) => new File([new Uint8Array(size)], 'a.mp4', { type: 'video/mp4' })

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root, picker: ReturnType<typeof useMediaPicker>
function Probe() {
  picker = useMediaPicker()
  return null
}

beforeEach(() => {
  h.toast.mockReset()
  h.seen = []
  h.tooBig = false
  h.labels = []
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  void act(() => root.render(<Probe />))
})
afterEach(() => {
  void act(() => root.render(null))
  host.remove()
})

describe('a big video', () => {
  it('goes to the ingest shrunk, with the percent on the busy button', async () => {
    let out: Awaited<ReturnType<typeof picker.pick>> | undefined
    await act(async () => {
      out = await picker.pick(video(50))
    })
    expect(out).toEqual({ kind: 'video', hash: 'h' })
    expect(h.seen[0]).toMatchObject({ small: true })
    expect(busyText(0.5)).toBe('Shrinking the video… 50%')
    expect(busyText(null)).toBe('Loading…')
    expect(picker.busyLabel).toBe('Loading…')
  })

  it('a small one is taken as it is', async () => {
    const f = video(5)
    await act(async () => {
      await picker.pick(f)
    })
    expect(h.seen[0]).toBe(f)
  })

  it('still too big after shrinking: says a shorter clip will fit', async () => {
    h.tooBig = true
    await act(async () => {
      await picker.pick(video(500))
    })
    expect(h.toast).toHaveBeenCalledWith(
      'That video is still too big after squeezing it. Max 100 MB, so a shorter clip will fit.',
    )
    expect(mediaErrorText({ code: 'too-large', mb: 2 })).toBe('That file is too big. Max 2 MB.')
  })
})
