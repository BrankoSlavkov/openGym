// @vitest-environment happy-dom
// createWakeLock holds the screen awake exactly while its condition does (lib/wakelock.ts keeps
// the lock alive across tab switches; wakelock.test.ts covers that part).
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'

const lock = vi.hoisted(() => ({ requestWakeLock: vi.fn(), releaseWakeLock: vi.fn() }))
vi.mock('../lib/wakelock.ts', () => lock)
const { createWakeLock } = await import('./create-wake-lock.ts')

beforeEach(() => {
  lock.requestWakeLock.mockClear()
  lock.releaseWakeLock.mockClear()
})

describe('createWakeLock', () => {
  it('requests the lock while enabled and releases it when that turns false', () => {
    const [on, setOn] = createSignal(false)
    const dispose = createRoot((d) => {
      createWakeLock(on)
      return d
    })
    flush()
    expect(lock.requestWakeLock).not.toHaveBeenCalled()
    setOn(true)
    flush()
    expect(lock.requestWakeLock).toHaveBeenCalledTimes(1)
    expect(lock.releaseWakeLock).not.toHaveBeenCalled()
    setOn(false)
    flush()
    expect(lock.releaseWakeLock).toHaveBeenCalledTimes(1)
    expect(lock.requestWakeLock).toHaveBeenCalledTimes(1)
    dispose()
    expect(lock.releaseWakeLock).toHaveBeenCalledTimes(1)
  })

  it('lets the screen sleep again when its owner goes away mid-workout', () => {
    const dispose = createRoot((d) => {
      createWakeLock(() => true)
      return d
    })
    flush()
    expect(lock.requestWakeLock).toHaveBeenCalledTimes(1)
    dispose()
    expect(lock.releaseWakeLock).toHaveBeenCalledTimes(1)
  })
})
