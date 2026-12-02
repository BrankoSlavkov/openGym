/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import AlertsPage from './settings/AlertsPage.solid.tsx'
import { useStore } from '../store/useStore.ts'
import { unlock } from '../lib/sound.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

// The real module decides "supported" from navigator.audioSession, which each test sets up;
// unlock is spied on so the Sounds switch can be checked for its tap-time side effect.
vi.mock('../lib/sound.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/sound.ts')>()
  return { ...real, unlock: vi.fn(), chime: vi.fn() }
})

let host: HTMLElementTagNameMap['div'], root: TestRoot
const setAudioSession = (value: { type: string } | undefined) =>
  Object.defineProperty(navigator, 'audioSession', { value, configurable: true, writable: true })
beforeEach(() => {
  useStore.setState({
    user: null,
    S: {
      ...useStore.getInitialState().S,
      unit: 'kg',
      restSec: 90,
      restPauseSec: 15,
      sound: true,
      soundOnSilent: false,
      effort: 'none',
      gifSize: 'full',
      workouts: [],
      routines: [],
      exWeights: {},
    },
  })
  setAudioSession({ type: 'auto' })
  Object.defineProperty(navigator, 'userAgent', {
    value:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    configurable: true,
  })
  vi.mocked(unlock).mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  setAudioSession(undefined)
})

const mount = () => interact(() => root.render(() => <AlertsPage />))
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find(
    (r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title,
  )
const switchIn = (row: HTMLElement | undefined) =>
  requiredTestValue(row).querySelector<HTMLElement>('[role="switch"]') ||
  requiredTestValue(row).querySelector<HTMLInputElement>('input[type="checkbox"]') ||
  requiredTestValue(row).querySelector('button')

describe('Settings — play sounds when the phone is on silent', () => {
  it('is offered on a browser with an audio session (iOS), under the sound rows, with the music trade-off spelled out', () => {
    mount()
    const row = rowTitled('Play even on silent')
    expect(row).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(
      'Music playing on this phone stops during a workout and does not resume by itself.iPhone only',
    )
    const rows = [...host.querySelectorAll<HTMLElement>('.lrow')]
    expect(rows.indexOf(requiredTestValue(row))).toBe(rows.indexOf(requiredTestValue(rowTitled('Sound'))) + 1)
  })

  it('is not offered where the browser has no audio session API', () => {
    setAudioSession(undefined)
    mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('is not offered on macOS Safari, which has the API but no ring/silent switch', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      configurable: true,
    })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true })
    mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('is not offered while Sounds is off', () => {
    useStore.getState().update((s) => {
      s.sound = false
    })
    mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('writes soundOnSilent to the store', () => {
    mount()
    const sw = switchIn(rowTitled('Play even on silent'))
    expect(sw).toBeTruthy()
    interact(() => {
      requiredTestValue(sw).click()
    })
    expect(useStore.getState().S.soundOnSilent).toBe(true)
  })
})

describe('Settings — Play a sound unlocks audio from the tap', () => {
  it('turning Sounds on unlocks; turning it off does not', () => {
    useStore.getState().update((s) => {
      s.sound = false
    })
    mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Play a sound'))).click()
    })
    expect(useStore.getState().S.sound).toBe(true)
    expect(unlock).toHaveBeenCalledWith(true)
    vi.mocked(unlock).mockClear()
    mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Play a sound'))).click()
    })
    expect(useStore.getState().S.sound).toBe(false)
    expect(unlock).not.toHaveBeenCalled()
  })
})

// Discord (asierlama): the buzz on or off on its own, the way the sound is.
describe('Settings — vibrate', () => {
  const setVibrateApi = (value: { (): boolean; (): boolean } | undefined) =>
    Object.defineProperty(navigator, 'vibrate', { value, configurable: true, writable: true })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate')
  })

  it('is offered where the browser can vibrate, on by default, below the sound rows', () => {
    setVibrateApi(() => true)
    mount()
    const row = rowTitled('Vibrate')
    expect(row).toBeTruthy()
    expect(requiredTestValue(switchIn(row)).getAttribute('aria-checked')).toBe('true')
    const rows = [...host.querySelectorAll<HTMLElement>('.lrow')]
    expect(rows.indexOf(requiredTestValue(row))).toBeGreaterThan(
      rows.indexOf(requiredTestValue(rowTitled('Play a sound'))),
    )
    expect(rows.indexOf(requiredTestValue(row))).toBeLessThan(
      rows.indexOf(requiredTestValue(rowTitled('Flash the screen'))),
    )
  })

  it('stays on offer with Sounds off: the buzz does not depend on the sound', () => {
    setVibrateApi(() => true)
    useStore.getState().update((s) => {
      s.sound = false
    })
    mount()
    expect(rowTitled('Vibrate')).toBeTruthy()
  })

  it('writes vibrate to the store, off and back on', () => {
    setVibrateApi(() => true)
    mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Vibrate'))).click()
    })
    expect(useStore.getState().S.vibrate).toBe(false)
    mount()
    expect(requiredTestValue(switchIn(rowTitled('Vibrate'))).getAttribute('aria-checked')).toBe('false')
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Vibrate'))).click()
    })
    expect(useStore.getState().S.vibrate).toBe(true)
  })

  // v1.3.11: an iPhone user looking for Vibrate finds it, greyed out, with the reason.
  it('on an iPhone (no navigator.vibrate) the row stays, disabled, says "Not on iPhone" and explains below', () => {
    setVibrateApi(undefined)
    mount()
    const row = rowTitled('Vibrate')
    expect(row).toBeTruthy()
    expect(requiredTestValue(row).classList.contains('dis')).toBe(true)
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(
      'Not on iPhone',
    )
    expect(requiredTestValue(switchIn(row)).hasAttribute('disabled')).toBe(true)
    expect(requiredTestValue(switchIn(row)).getAttribute('aria-checked')).toBe('false')
    expect(host.textContent).toContain('iPhone doesn’t let RepLedger vibrate. A sound or a flash does the job.')
  })

  it('a desktop browser without vibration shows it disabled as not supported, with no iPhone footer', () => {
    setVibrateApi(undefined)
    Object.defineProperty(navigator, 'userAgent', {
      value: 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/130.0',
      configurable: true,
    })
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Vibrate')).querySelector<HTMLElement>('.lrow-s')).textContent,
    ).toBe('Not supported in this browser.')
    expect(host.textContent).not.toContain('iPhone doesn’t let RepLedger vibrate')
  })
})

describe('Settings — which sound', () => {
  it('shows the chime by default and Classic beeps for classicChime, only while sound is on', () => {
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Chime (louder)')
    useStore.getState().update((s) => {
      s.classicChime = true
    })
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Classic beeps')
    useStore.getState().update((s) => {
      s.sound = false
    })
    mount()
    expect(rowTitled('Sound')).toBeUndefined()
  })

  // #306: a few sounds to pick from, each heard as it is picked.
  it("names the picked sound on the row; an older app's classic switch still reads as Classic", () => {
    useStore.getState().update((s) => {
      s.restSound = 'whistle'
    })
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Whistle')
    useStore.getState().update((s) => {
      s.classicChime = true
    })
    mount()
    expect(
      requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent,
    ).toBe('Classic beeps')
  })
})
