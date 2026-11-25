import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vite-plus/test'
import PhotoCamera, { cameraError } from './PhotoCamera.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'


/* #951: the progress-photo camera. happy-dom has no camera, so getUserMedia is stood in for. */
let host: HTMLElementTagNameMap['div'], root: TestRoot, saved: PropertyDescriptor|undefined
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  saved = Object.getOwnPropertyDescriptor(navigator, 'mediaDevices')
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  if (saved) Object.defineProperty(navigator, 'mediaDevices', saved)
  else Reflect.deleteProperty(navigator, 'mediaDevices')
})
const setDevices = (v: unknown) => Object.defineProperty(navigator, 'mediaDevices', { value: v, configurable: true })
const flush = () =>
  interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 0))
  })
const photo = (n: string|number): NonNullable<React.ComponentProps<typeof PhotoCamera>['photos']>[number] => ({
  key: 'k' + n,
  d: '2026-10-0' + n,
  m: { kind: 'image', hash: String(n).padStart(64, '0'), mime: 'image/jpeg', size: 1, width: 3, height: 4, at: 1 },
})

describe('PhotoCamera', () => {
  it('reads a refused camera as denied and anything else as unavailable', () => {
    expect(cameraError({ name: 'NotAllowedError' })).toBe('denied')
    expect(cameraError({ name: 'SecurityError' })).toBe('denied')
    expect(cameraError({ name: 'NotFoundError' })).toBe('unavailable')
    expect(cameraError(null)).toBe('unavailable')
  })
  it('without a camera it says so and offers the camera app, a file input for the front camera', async () => {
    setDevices(undefined)
    void interact(() => root.render(<PhotoCamera photos={[]} close={() => {}} onUse={() => {}} />))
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
    void interact(() => root.render(<PhotoCamera photos={[photo(1)]} close={close} onUse={onUse} />))
    await flush()
    expect(host.textContent).toContain('The camera is switched off for openGym')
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
  it('opens the front camera first, a flip asks for the rear one, and closing stops the stream', async () => {
    const stop = vi.fn()
    const stream = () => {
      const s = typeof MediaStream === 'function' ? new MediaStream() : {}
      Object.defineProperty(s, 'getTracks', { value: () => [{ stop }] })
      return s
    }
    const gum = vi.fn<(_constraints: { video: { facingMode: { ideal: string } } }) => Promise<unknown>>(async () => stream())
    setDevices({ getUserMedia: gum })
    void interact(() => root.render(<PhotoCamera photos={[photo(1), photo(2)]} close={() => {}} onUse={() => {}} />))
    expect(host.textContent).toContain('Waking up the camera')
    expect($<HTMLButtonElement>(host, '.pc-shutter').disabled).toBe(true) // until the video plays
    await flush()
    expect(requiredTestValue(gum.mock.calls[0][0]).video.facingMode).toEqual({ ideal: 'user' })
    expect($<HTMLVideoElement>(host, 'video').className).toContain('mirror')
    await interactAsync(async () => {
      $(host, '[aria-label="Switch camera"]').click()
    })
    await flush()
    expect(stop).toHaveBeenCalledTimes(1)
    expect(requiredTestValue(gum.mock.calls[1][0]).video.facingMode).toEqual({ ideal: 'environment' })
    expect($<HTMLVideoElement>(host, 'video').className).not.toContain('mirror')
    // The overlay picker: the latest photo first, and Off.
    void interact(() => $(host, '.pc-side').click())
    const opts = [...host.querySelectorAll<HTMLElement>('.pc-pick')]
    expect(opts.map((o) => o.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false'])
    void interact(() => opts[0].click())
    expect(host.textContent).toContain('No overlay')
    void interact(() => root.render(null))
    expect(stop).toHaveBeenCalledTimes(2)
  })
})
