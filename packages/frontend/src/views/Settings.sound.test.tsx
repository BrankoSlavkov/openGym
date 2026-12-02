import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings, { RestSoundSheet } from './Settings.tsx'
import { chime, unlock } from '../lib/sound.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
    user: null,
    update: (mut: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      const next = structuredClone(state.S)
      mut(requiredTestValue(next))
      state.S = next
    },
    replaceState: vi.fn(),
    setUser: vi.fn(),
    pullState: vi.fn(),
    pushState: vi.fn(),
    signOut: vi.fn(),
    signOutAll: vi.fn(),
    resetDemo: vi.fn(),
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  useStore.select = (select: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => select(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ toast: vi.fn(), openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../lib/api.ts', () => ({
  api: vi.fn(),
  webauthnOK: () => false,
  passkeyLogin: vi.fn(),
  passkeyRegister: vi.fn(),
  IS_ANDROID: false,
}))
vi.mock('../lib/push.ts', () => ({
  pushSupported: () => false,
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  sendTestPush: vi.fn(),
}))
vi.mock('../lib/wakelock.ts', () => ({ wakeLockSupported: () => false }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
}))
// The real module decides "supported" from navigator.audioSession, which each test sets up;
// unlock is spied on so the Sounds switch can be checked for its tap-time side effect.
vi.mock('../lib/sound.ts', async (importOriginal) => {
  const real = await importOriginal<typeof import('../lib/sound.ts')>()
  return { ...real, unlock: vi.fn(), chime: vi.fn() }
})

globalThis.__APP_VERSION__ ??= 'test'

let host: HTMLElementTagNameMap['div'], root: TestRoot
const setAudioSession = (value: { type: string }|undefined) =>
  Object.defineProperty(navigator, 'audioSession', { value, configurable: true, writable: true })
beforeEach(() => {
  mocks.S = {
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
  }
  setAudioSession({ type: 'auto' })
  Object.defineProperty(navigator, 'userAgent', {
    value:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
    configurable: true,
  })
  vi.mocked(unlock).mockClear()
  vi.mocked(chime).mockClear()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  setAudioSession(undefined)
})

const mount = (page: React.ComponentProps<typeof Settings>['page'] = 'alerts') => interact(() => root.render(<Settings page={page} />))
const rowTitled = (title: string) =>
  [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.querySelector<HTMLElement>('.lrow-t')?.textContent === title)
const switchIn = (row: HTMLElement|undefined) =>
  requiredTestValue(row).querySelector<HTMLElement>('[role="switch"]') || requiredTestValue(row).querySelector<HTMLInputElement>('input[type="checkbox"]') || requiredTestValue(row).querySelector('button')

describe('Settings — play sounds when the phone is on silent', () => {
  it('is offered on a browser with an audio session (iOS), under the sound rows, with the music trade-off spelled out', () => {
    void mount()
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
    void mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('is not offered on macOS Safari, which has the API but no ring/silent switch', () => {
    Object.defineProperty(navigator, 'userAgent', {
      value:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      configurable: true,
    })
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 0, configurable: true })
    void mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('is not offered while Sounds is off', () => {
    requiredTestValue(mocks.S).sound = false
    void mount()
    expect(rowTitled('Play even on silent')).toBeUndefined()
  })

  it('writes soundOnSilent to the store', () => {
    void mount()
    const sw = switchIn(rowTitled('Play even on silent'))
    expect(sw).toBeTruthy()
    interact(() => {
      requiredTestValue(sw).click()
    })
    expect(requiredTestValue(mocks.S).soundOnSilent).toBe(true)
  })
})

describe('Settings — Play a sound unlocks audio from the tap', () => {
  it('turning Sounds on unlocks; turning it off does not', () => {
    requiredTestValue(mocks.S).sound = false
    void mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Play a sound'))).click()
    })
    expect(requiredTestValue(mocks.S).sound).toBe(true)
    expect(unlock).toHaveBeenCalledWith(true)
    vi.mocked(unlock).mockClear()
    void mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Play a sound'))).click()
    })
    expect(requiredTestValue(mocks.S).sound).toBe(false)
    expect(unlock).not.toHaveBeenCalled()
  })
})

describe('Settings — optional timed-set overtime', () => {
  it('offers the opt-in in Fine-tuning and writes the preference', async () => {
    void mount('advanced')
    await vi.waitFor(() => expect(rowTitled('Keep timing after target')).toBeTruthy())
    const row = rowTitled('Keep timing after target')
    expect(row).toBeTruthy()
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe(
      'Timed sets continue up to 15 extra minutes. Tap Done to log the actual duration.',
    )
    const sw = switchIn(row)
    expect(requiredTestValue(sw).getAttribute('aria-label')).toBe('Keep timing after target')
    interact(() => {
      requiredTestValue(sw).click()
    })
    expect(requiredTestValue(mocks.S).timedSetOvertime).toBe(true)
  })
})

// Discord (asierlama): the buzz on or off on its own, the way the sound is.
describe('Settings — vibrate', () => {
  const setVibrateApi = (value: { (): boolean; (): boolean }|undefined) =>
    Object.defineProperty(navigator, 'vibrate', { value, configurable: true, writable: true })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'vibrate')
  })

  it('is offered where the browser can vibrate, on by default, below the sound rows', () => {
    setVibrateApi(() => true)
    void mount()
    const row = rowTitled('Vibrate')
    expect(row).toBeTruthy()
    expect(requiredTestValue(switchIn(row)).getAttribute('aria-checked')).toBe('true')
    const rows = [...host.querySelectorAll<HTMLElement>('.lrow')]
    expect(rows.indexOf(requiredTestValue(row))).toBeGreaterThan(rows.indexOf(requiredTestValue(rowTitled('Play a sound'))))
    expect(rows.indexOf(requiredTestValue(row))).toBeLessThan(rows.indexOf(requiredTestValue(rowTitled('Flash the screen'))))
  })

  it('stays on offer with Sounds off: the buzz does not depend on the sound', () => {
    setVibrateApi(() => true)
    requiredTestValue(mocks.S).sound = false
    void mount()
    expect(rowTitled('Vibrate')).toBeTruthy()
  })

  it('writes vibrate to the store, off and back on', () => {
    setVibrateApi(() => true)
    void mount()
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Vibrate'))).click()
    })
    expect(requiredTestValue(mocks.S).vibrate).toBe(false)
    void mount()
    expect(requiredTestValue(switchIn(rowTitled('Vibrate'))).getAttribute('aria-checked')).toBe('false')
    interact(() => {
      requiredTestValue(switchIn(rowTitled('Vibrate'))).click()
    })
    expect(requiredTestValue(mocks.S).vibrate).toBe(true)
  })

  // v1.3.11: an iPhone user looking for Vibrate finds it, greyed out, with the reason.
  it('on an iPhone (no navigator.vibrate) the row stays, disabled, says "Not on iPhone" and explains below', () => {
    setVibrateApi(undefined)
    void mount()
    const row = rowTitled('Vibrate')
    expect(row).toBeTruthy()
    expect(requiredTestValue(row).classList.contains('dis')).toBe(true)
    expect(requiredTestValue(requiredTestValue(row).querySelector<HTMLElement>('.lrow-s')).textContent).toBe('Not on iPhone')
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
    void mount()
    expect(requiredTestValue(requiredTestValue(rowTitled('Vibrate')).querySelector<HTMLElement>('.lrow-s')).textContent).toBe('Not supported in this browser.')
    expect(host.textContent).not.toContain('iPhone doesn’t let RepLedger vibrate')
  })
})

describe('Settings — which sound', () => {
  it('shows the chime by default and Classic beeps for classicChime, only while sound is on', () => {
    void mount()
    expect(requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Chime (louder)')
    requiredTestValue(mocks.S).classicChime = true
    void mount()
    expect(requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Classic beeps')
    requiredTestValue(mocks.S).sound = false
    void mount()
    expect(rowTitled('Sound')).toBeUndefined()
  })

  // #306: a few sounds to pick from, each heard as it is picked.
  it("names the picked sound on the row; an older app's classic switch still reads as Classic", () => {
    requiredTestValue(mocks.S).restSound = 'whistle'
    void mount()
    expect(requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Whistle')
    requiredTestValue(mocks.S).classicChime = true
    void mount()
    expect(requiredTestValue(requiredTestValue(rowTitled('Sound')).querySelector<HTMLElement>('.lrow-v')).textContent).toBe('Classic beeps')
  })

  it('the sheet lists every sound, ticks the current one, and plays and stores each one tapped', () => {
    const close = vi.fn()
    // the mocked store does not re-render on its own: render again to read the new tick
    const render = () => interact(() => root.render(<RestSoundSheet close={close} />))
    void render()
    expect([...host.querySelectorAll<HTMLElement>('.lrow-t')].map((e) => e.textContent)).toEqual([
      'Chime (louder)',
      'Classic beeps',
      'Bell',
      'Beep-beep',
      'Whistle',
      'Soft',
      'Add a sound', // and a sound of your own (v1.4.5)
      // and one for each kind of rest (#165)
      'After a warm-up set',
      'Between working sets',
      'Between superset rounds',
      'Before the next exercise',
    ])
    expect(requiredTestValue(rowTitled('Chime (louder)')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()

    interact(() => {
      requiredTestValue(rowTitled('Bell')).click()
    })
    expect(mocks.S).toMatchObject({ restSound: 'bell', classicChime: false })
    expect(chime).toHaveBeenLastCalledWith(true, 'bell')
    expect(unlock).toHaveBeenCalled()
    void render()
    expect(requiredTestValue(rowTitled('Bell')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()
    expect(requiredTestValue(rowTitled('Chime (louder)')).querySelector<HTMLElement>('.lrow-k')).toBeNull()
    expect(close).not.toHaveBeenCalled()

    // Classic keeps the old switch in step, so an app from before #306 plays it too
    interact(() => {
      requiredTestValue(rowTitled('Classic beeps')).click()
    })
    expect(mocks.S).toMatchObject({ restSound: 'classic', classicChime: true })
    expect(chime).toHaveBeenLastCalledWith(true, 'classic')
    interact(() => {
      requiredTestValue(rowTitled('Soft')).click()
    })
    expect(mocks.S).toMatchObject({ restSound: 'soft', classicChime: false })

    interact(() => {
      ;requiredTestValue([...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent === 'Done')).click()
    })
    expect(close).toHaveBeenCalled()
  })

  it('each kind of rest follows the rest until it gets a sound of its own (#165)', async () => {
    const { RestKindSheet } = await import('./Settings.tsx')
    const close = vi.fn()
    const render = () => interact(() => root.render(<RestKindSheet kind="exercise" close={close} />))
    void render()
    expect(requiredTestValue(rowTitled('Same as the rest (Chime (louder))')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()
    interact(() => {
      requiredTestValue(rowTitled('Whistle')).click()
    })
    expect(requiredTestValue(mocks.S).restSoundByKind).toEqual({ exercise: 'whistle' })
    expect(chime).toHaveBeenLastCalledWith(true, 'whistle')
    void render()
    expect(requiredTestValue(rowTitled('Whistle')).querySelector<HTMLElement>('.lrow-k')).toBeTruthy()
    interact(() => {
      requiredTestValue(rowTitled('Same as the rest (Chime (louder))')).click()
    })
    expect('restSoundByKind' in requiredTestValue(mocks.S)).toBe(false)
  })
})
