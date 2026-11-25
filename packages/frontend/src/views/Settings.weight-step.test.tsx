import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
import { confirmSheet } from '../sheets.tsx'
import { bindUI } from '../components/ui.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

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
  loadStarterPlan: vi.fn(),
  starterPlanSheet: vi.fn(),
  confirmSheet: vi.fn(),
  equipmentProfileSheet: vi.fn(),
}))

// The Settings view reads the build-time version constant at render time.
globalThis.__APP_VERSION__ ??= 'test'

// SelectRow opens its choices through the bound UI store; capture the sheet to render it here.
let sheet: ((close: () => void) => React.ReactNode)|null = null
bindUI({
  getState: () => ({
    openSheet: (render: import('../store/useUI.ts').SheetEntry['render']) => {
      sheet = render
      return { close: () => {} }
    },
  }),
})

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  sheet = null
  mocks.S = {
    unit: 'kg',
    restSec: 90,
    restPauseSec: 15,
    sound: false,
    effort: 'none',
    gifSize: 'full',
    workouts: [],
    exWeights: {},
    routines: [
      {
        id: 'r',
        name: 'Plan',
        ex: [
          { id: '0025', sets: 3, reps: 5, inc: 2.5 },
          { id: '0031', sets: 3, reps: 8, inc: 5 },
          { id: '0032', sets: 3, reps: 8 },
        ],
      },
    ],
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Settings page="units" />))
const rowOf = (text: string) => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes(text))
const choose = (label: string|undefined) => {
  act(() => {
    requiredTestValue(rowOf('Weight step')).click()
  })
  const box = document.createElement('div')
  document.body.appendChild(box)
  const sheetRoot = createRoot(box)
  act(() => sheetRoot.render(requiredTestValue(sheet)(() => {})))
  const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find((b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === label)
  expect(option).toBeTruthy()
  act(() => {
    requiredTestValue(option).click()
  })
  act(() => sheetRoot.unmount())
  box.remove()
}

describe('Settings: one weight step for every exercise', () => {
  it('starts on Automatic and offers no bulk change', () => {
    void mount()
    expect(requiredTestValue(rowOf('Weight step')).textContent).toContain('Automatic')
    expect(rowOf('Apply to all exercises')).toBeUndefined()
  })

  it('picks 0.25 kg for this unit only, then applies it to every exercise after asking how many', () => {
    void mount()
    choose('0.25 kg')
    expect(requiredTestValue(mocks.S).wstep).toEqual({ kg: 0.25 })
    void mount()
    const apply = rowOf('Apply to all exercises')
    expect(requiredTestValue(apply).textContent).toContain('2 exercises have a step of their own.')
    act(() => {
      requiredTestValue(apply).click()
    })
    const ask = requiredTestValue(vi.mocked(confirmSheet).mock.calls.at(-1))[0]
    expect(ask.title).toBe('Use 0.25 kg for every exercise?')
    expect(ask.message).toContain('2 exercises in your routines change to it.')
    void act(() => requiredTestValue(ask.onConfirm)())
    expect(requiredTestValue(requiredTestValue(mocks.S).routines)[0].ex.map((e) => e.inc)).toEqual([undefined, undefined, undefined])
    void mount()
    expect(rowOf('Apply to all exercises')).toBeUndefined()
  })

  it('offers 0.1 in pounds as well', () => {
    requiredTestValue(mocks.S).unit = 'lb'
    void mount()
    choose('0.1 lb')
    expect(requiredTestValue(mocks.S).wstep).toEqual({ lb: 0.1 })
  })
})
