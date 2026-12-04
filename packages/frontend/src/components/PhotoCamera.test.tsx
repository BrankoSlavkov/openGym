/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import PhotoCamera, { type CameraPhoto } from './PhotoCamera.solid.tsx'
import { cameraError } from './photo-camera/create-camera-stream.solid.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

/* #951: the progress-photo camera. happy-dom has no camera, so getUserMedia is stood in for. */
let host: HTMLElementTagNameMap['div'], root: TestRoot, saved: PropertyDescriptor | undefined
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  saved = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.restoreAllMocks()
  if (saved) Object.defineProperty(navigator, 'mediaDevices', saved)
  else Reflect.deleteProperty(navigator, 'mediaDevices')
})
const setDevices = (v: unknown) => Object.defineProperty(navigator, 'mediaDevices', { value: v, configurable: true })
const flush = () =>
  interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
const photo = (n: string | number): CameraPhoto => ({
  key: 'k' + n,
  d: '2026-10-0' + n,
  m: { kind: 'image', hash: String(n).padStart(64, '0'), mime: 'image/jpeg', size: 1, width: 3, height: 4, at: 1 },
})

function streamWithStop(stop: () => void) {
  const stream = new MediaStream()
  Object.defineProperty(stream, 'getTracks', { value: () => [{ stop }] })
  return stream
}

describe('PhotoCamera', () => {
  it('reads a refused camera as denied and anything else as unavailable', () => {
    expect(cameraError({ name: 'NotAllowedError' })).toBe('denied')
    expect(cameraError({ name: 'SecurityError' })).toBe('denied')
    expect(cameraError({ name: 'NotFoundError' })).toBe('unavailable')
    expect(cameraError(null)).toBe('unavailable')
  })
  it('without a camera it says so and offers the camera app, a file input for the front camera', async () => {
    setDevices(undefined)
    interact(() => root.render(() => <PhotoCamera photos={[]} close={() => {}} onUse={() => {}} />))
    await flush()
    expect(host.textContent).toContain('No live camera here')
    expect(host.textContent).toContain('Use the camera app')
    const input = host.querySelector<HTMLElement>('input[type=file]')
    expect(requiredTestValue(input).getAttribute('capture')).toBe('user')
    expect(requiredTestValue(input).getAttribute('accept')).toBe('image/*')
  })
  it('a refusal says how to allow it, and a file from the camera app is used and closes', async () => {
    const stop = vi.fn()
    setDevices({
      getUserMedia: vi.fn(async () => {
        const e = new Error('no')
        e.name = 'NotAllowedError'
        throw e
      }),
    })
    const onUse = vi.fn(async () => {}),
      close = vi.fn()
    interact(() => root.render(() => <PhotoCamera photos={[photo(1)]} close={close} onUse={onUse} />))
    await flush()
    expect(host.textContent).toContain('The camera is switched off for RepLedger')
    const input = host.querySelector<HTMLElement>('input[type=file]')
    const f = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
    Object.defineProperty(input, 'files', { value: [f], configurable: true })
    await interactAsync(async () => {
      requiredTestValue(input).dispatchEvent(new Event('change', { bubbles: true }))
    })
    expect(onUse).toHaveBeenCalledWith(f)
    expect(close).toHaveBeenCalled()
    expect(stop).not.toHaveBeenCalled()
  })
  it('stops a live stream as soon as Close is pressed', async () => {
    const stop = vi.fn()
    const close = vi.fn()
    setDevices({ getUserMedia: async () => streamWithStop(stop) })
    interact(() => root.render(() => <PhotoCamera close={close} />))
    await flush()
    const video = $<HTMLVideoElement>(host, 'video')
    expect(video.srcObject).toBeTruthy()
    interact(() => $(host, 'button[aria-label="Close"]').click())
    expect(close).toHaveBeenCalledOnce()
    expect(stop).toHaveBeenCalledOnce()
    expect(video.srcObject).toBeNull()
    interact(() => root.unmount())
    expect(stop).toHaveBeenCalledOnce()
  })

  it('stops a stream that arrives after unmount', async () => {
    const stop = vi.fn()
    const stream = streamWithStop(stop)
    let resolve!: (value: typeof stream) => void
    const pending = new Promise<typeof stream>((done) => {
      resolve = done
    })
    setDevices({ getUserMedia: () => pending })
    interact(() => root.render(() => <PhotoCamera close={() => {}} />))
    interact(() => root.unmount())
    await interactAsync(async () => {
      resolve(stream)
    })
    expect(stop).toHaveBeenCalledOnce()
  })

  it('stops on capture and starts a fresh stream for a retake', async () => {
    const stop = vi.fn()
    const getUserMedia = vi.fn(async () => streamWithStop(stop))
    setDevices({ getUserMedia })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      translate: vi.fn(),
      scale: vi.fn(),
      drawImage: vi.fn(),
    } as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((cb) => cb(new Blob(['photo'])))

    interact(() => root.render(() => <PhotoCamera close={() => {}} />))
    await flush()
    const video = $<HTMLVideoElement>(host, 'video')
    Object.defineProperties(video, { videoWidth: { value: 640 }, videoHeight: { value: 480 } })
    interact(() => video.dispatchEvent(new Event('playing')))
    await interactAsync(() => $<HTMLButtonElement>(host, '.pc-shutter').click())
    expect(host.textContent).toContain('Keep this one?')
    expect(stop).toHaveBeenCalledOnce()
    expect(video.srcObject).toBeNull()

    await interactAsync(() =>
      requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent === 'Retake')).click(),
    )
    expect(getUserMedia).toHaveBeenCalledTimes(2)
    expect($<HTMLVideoElement>(host, 'video').srcObject).toBeTruthy()
  })

  it('opens the front camera first, a flip asks for the rear one, and closing stops the stream', async () => {
    const stop = vi.fn()
    const gum = vi.fn(async (_constraints: MediaStreamConstraints) => streamWithStop(stop))
    setDevices({ getUserMedia: gum })
    interact(() => root.render(() => <PhotoCamera photos={[photo(1), photo(2)]} close={() => {}} onUse={() => {}} />))
    expect(host.textContent).toContain('Waking up the camera')
    expect($<HTMLButtonElement>(host, '.pc-shutter').disabled).toBe(true) // until the video plays
    await flush()
    expect(requiredTestValue(gum.mock.calls[0][0])?.video).toMatchObject({ facingMode: { ideal: 'user' } })
    expect($<HTMLVideoElement>(host, 'video').className).toContain('mirror')
    await interactAsync(async () => {
      $(host, '[aria-label="Switch camera"]').click()
    })
    await flush()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(requiredTestValue(gum.mock.calls[1][0])?.video).toMatchObject({ facingMode: { ideal: 'environment' } })
    expect($<HTMLVideoElement>(host, 'video').className).not.toContain('mirror')
    // The overlay picker: the latest photo first, and Off.
    interact(() => $(host, '.pc-side').click())
    const opts = [...host.querySelectorAll<HTMLElement>('.pc-pick')]
    expect(opts.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false'])
    interact(() => opts[0].click())
    expect(host.textContent).toContain('No overlay')
    interact(() => root.render(null))
    expect(stop).toHaveBeenCalledTimes(2)
  })
})
