// Shared by the Solid form-video tests (migration-plan.md, E1): a video ref, a server's caps, a
// memory media store, and picking a file on the filming sheet. The ingest is mocked by each test file.
import { expect, vi } from 'vite-plus/test'
import { useUI } from '../../store/useUI.ts'
import { createMediaStore, memoryBackend, _setMediaStore } from '../../lib/media-store.ts'
import type { MediaRef } from '../../lib/domain-types.ts'
import type { MediaConfig } from '../../generated/models/index.ts'
import { interact, interactAsync } from '../../test-mount.ts'

export const hex = (n: number) => n.toString(16).padStart(2, '0').repeat(32)

export const video = (n: number, extra: Partial<MediaRef> = {}): MediaRef => ({
  kind: 'video',
  hash: hex(n),
  mime: 'video/mp4',
  size: 400000,
  width: 720,
  height: 1280,
  dur: 6,
  codec: 'avc1',
  poster: { hash: hex(n + 100), mime: 'image/webp', size: 2000, width: 270, height: 480 },
  at: 1,
  ...extra,
})

export const CAPS: MediaConfig = {
  imageMB: 2,
  gifMB: 8,
  videoMB: 25,
  videoSec: 30,
  quotaMB: 200,
  workouts: true,
  days: true,
}

export const mediaError = (code: string | undefined, extra: { sec?: number; mb?: number }) =>
  Object.assign(new Error(code), { code, ...extra })

/** A fresh in-memory media store that hands out one blob URL. */
export function memoryMedia(persistent = true) {
  const media = createMediaStore(
    { ...memoryBackend(), persistent, name: 'test' },
    { objectURL: { createObjectURL: () => 'blob:t/1', revokeObjectURL(this: void) {} } },
  )
  _setMediaStore(media)
  return media
}

/** Lets the media store's async answers land. */
export const settle = async (rounds = 8) => {
  for (let i = 0; i < rounds; i++)
    await interactAsync(async () => {
      await new Promise((r) => setTimeout(r, 0))
    })
}

/** Picks a video on the filming sheet (the camera input or the other one) and waits for its toast. */
export async function choose(host: HTMLElement, which = 'capture') {
  useUI.setState({ toastMsg: '' })
  const input =
    which === 'capture'
      ? host.querySelector<HTMLInputElement>('input[type="file"][capture]')
      : host.querySelector<HTMLInputElement>('input[type="file"]:not([capture])')
  if (!input) throw new Error('no file input')
  Object.defineProperty(input, 'files', {
    value: [new File(['x'], 'VID_0001.MOV', { type: 'video/quicktime' })],
    configurable: true,
  })
  interact(() => {
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await vi.waitFor(() => expect(useUI.getState().toastMsg).not.toBe(''))
  await settle()
}
