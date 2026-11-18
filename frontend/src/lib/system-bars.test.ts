// @ts-nocheck — migrated legacy module. Add types before enabling strict checking.
// On the Android app the status bar icons stayed white on the light theme and could not be read
// (Android 15 draws the page under them). The page tells the native side which theme it resolved
// to; nothing else may hear about it, and an APK without the plugin must not break the theme.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'

const h = vi.hoisted(() => {
  vi.stubEnv('VITE_MOBILE', '1')
  return { platform: 'android', calls: [], fail: false }
})

const pluginProxy = () => new Proxy({}, {
  get: (_, prop) => {
    if (prop === 'then') return () => new Promise(() => {})
    return async arg => {
      if (h.fail) throw new Error('"BarIcons" plugin is not implemented on android')
      h.calls.push([String(prop), arg])
    }
  },
})

vi.mock('@capacitor/core', () => ({
  Capacitor: { getPlatform: () => h.platform },
  registerPlugin: () => pluginProxy(),
  SystemBars: { setStyle: async arg => { h.calls.push(['ios.setStyle', arg]) } },
}))

beforeEach(() => {
  vi.resetModules()
  h.calls = []
  h.platform = 'android'
  h.fail = false
})

describe('system bars follow the theme on Android', () => {
  it('asks for dark icons on light and light icons on dark, once per change', async () => {
    const { setSystemBarsLight } = await import('./system-bars.ts')
    await setSystemBarsLight(true)
    await setSystemBarsLight(true)
    await setSystemBarsLight(false)
    expect(h.calls).toEqual([['setStyle', { light: true }], ['setStyle', { light: false }]])
  })

  it('on iOS, Capacitor\'s SystemBars sets the status bar style', async () => {
    h.platform = 'ios'
    const { setSystemBarsLight } = await import('./system-bars.ts')
    await setSystemBarsLight(true)
    await setSystemBarsLight(false)
    expect(h.calls).toEqual([['ios.setStyle', { style: 'LIGHT' }], ['ios.setStyle', { style: 'DARK' }]])
  })

  it('stays quiet in a browser shell', async () => {
    h.platform = 'web'
    const { setSystemBarsLight } = await import('./system-bars.ts')
    await setSystemBarsLight(true)
    expect(h.calls).toEqual([])
  })

  it('an APK without the plugin is not an error', async () => {
    h.fail = true
    const { setSystemBarsLight } = await import('./system-bars.ts')
    await expect(setSystemBarsLight(true)).resolves.toBeUndefined()
  })

})

describe('the accent reaches what Android draws itself (#980)', () => {
  it('sends each accent once, a preset key or an own colour', async () => {
    const { setSystemAccent } = await import('./system-bars.ts')
    await setSystemAccent('sky')
    await setSystemAccent('sky')
    await setSystemAccent('#123456')
    await setSystemAccent(undefined)
    expect(h.calls).toEqual([['setAccent', { accent: 'sky' }], ['setAccent', { accent: '#123456' }]])
  })

  it('iOS has nothing to set natively, and an old APK is no error', async () => {
    h.platform = 'ios'
    let m = await import('./system-bars.ts')
    await m.setSystemAccent('sky')
    expect(h.calls).toEqual([])
    vi.resetModules(); h.platform = 'android'; h.fail = true
    m = await import('./system-bars.ts')
    await expect(m.setSystemAccent('sky')).resolves.toBeUndefined()
  })

})
