// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// #821: Android can keep openGym upright (or sideways) without touching the phone's auto-rotate.
// The choice is per device, survives a restart, and an APK without the plugin keeps working.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'

const h = vi.hoisted(() => ({ calls: [], fail: false }))

const pluginProxy = () => new Proxy({}, {
  get: (_, prop) => {
    if (prop === 'then') return () => new Promise(() => {})
    return async arg => {
      if (h.fail) throw new Error('"Orientation" plugin is not implemented on android')
      h.calls.push([String(prop), arg])
    }
  },
})
vi.mock('@capacitor/core', () => ({ registerPlugin: () => pluginProxy() }))

const memory = () => {
  const m = new Map()
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m }
}

beforeEach(() => {
  vi.resetModules()
  h.calls = []
  h.fail = false
  globalThis.Capacitor = { getPlatform: () => 'android' }
})

describe('screen orientation (#821)', () => {
  it('follows the phone until told otherwise, and remembers the choice on this device', async () => {
    const { readOrientation, setOrientation } = await import('./orientation.ts')
    const st = memory()
    expect(readOrientation(st)).toBe('auto')
    await setOrientation('portrait', st)
    expect(readOrientation(st)).toBe('portrait')
    expect(h.calls).toEqual([['lock', { mode: 'portrait' }]])
    await setOrientation('auto', st)
    expect(st.m.size).toBe(0)
    expect(readOrientation(st)).toBe('auto')
    st.setItem('gym_orientation', 'upside-down')
    expect(readOrientation(st)).toBe('auto')
  })

  it('does nothing off Android, and an APK without the plugin is no error', async () => {
    globalThis.Capacitor = { getPlatform: () => 'ios' }
    let m = await import('./orientation.ts')
    await m.applyOrientation('portrait')
    expect(h.calls).toEqual([])
    vi.resetModules()
    globalThis.Capacitor = { getPlatform: () => 'android' }
    h.fail = true
    m = await import('./orientation.ts')
    await expect(m.applyOrientation('landscape')).resolves.toBeUndefined()
  })

})
