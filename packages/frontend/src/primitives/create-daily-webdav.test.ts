// @vitest-environment happy-dom
// createDailyWebdav: the daily WebDAV backup is tried a little after start, every hour, and when
// the app comes back to the screen, only while it is enabled (lib/daily-webdav.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createRoot, createSignal, flush } from 'solid-js'

const run = vi.hoisted(() => ({ runBackup: vi.fn(() => Promise.resolve()) }))
vi.mock('../lib/webdav-run.ts', () => run)
const { createDailyWebdav } = await import('./create-daily-webdav.ts')

const setHidden = (hidden: boolean) => Object.defineProperty(document, 'hidden', { value: hidden, configurable: true })

beforeEach(() => {
  vi.useFakeTimers()
  run.runBackup.mockClear()
  setHidden(false)
})
afterEach(() => {
  vi.useRealTimers()
  setHidden(false)
})

describe('createDailyWebdav', () => {
  it('tries 15 s after start, then every hour, and on coming back to the screen', () => {
    const dispose = createRoot((d) => {
      createDailyWebdav(() => true)
      return d
    })
    flush()
    vi.advanceTimersByTime(14999)
    expect(run.runBackup).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(run.runBackup).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(3600000)
    expect(run.runBackup).toHaveBeenCalledTimes(2)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(run.runBackup).toHaveBeenCalledTimes(3)
    dispose()
    vi.advanceTimersByTime(3600000)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(run.runBackup).toHaveBeenCalledTimes(3)
  })

  it('does nothing while the app is in the background', () => {
    const dispose = createRoot((d) => {
      createDailyWebdav(() => true)
      return d
    })
    flush()
    setHidden(true)
    vi.advanceTimersByTime(3600000)
    document.dispatchEvent(new Event('visibilitychange'))
    expect(run.runBackup).not.toHaveBeenCalled()
    dispose()
  })

  it('starts and stops with its switch', () => {
    const [on, setOn] = createSignal(false)
    const dispose = createRoot((d) => {
      createDailyWebdav(on)
      return d
    })
    flush()
    vi.advanceTimersByTime(20000)
    expect(run.runBackup).not.toHaveBeenCalled()
    setOn(true)
    flush()
    vi.advanceTimersByTime(15000)
    expect(run.runBackup).toHaveBeenCalledTimes(1)
    setOn(false)
    flush()
    vi.advanceTimersByTime(3600000)
    expect(run.runBackup).toHaveBeenCalledTimes(1)
    dispose()
  })
})
