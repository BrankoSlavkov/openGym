import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Settings from './Settings.tsx'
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
    routines: [],
    exWeights: {},
  }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

const mount = () => act(() => root.render(<Settings page="advanced" />))
const row = () => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Planned sessions start from'))
const choose = (label: string|undefined) => {
  act(() => {
    requiredTestValue(row()).click()
  })
  expect(sheet).toBeTypeOf('function')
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

describe('Settings — planned sessions start from', () => {
  it('reads an older profile without the setting as the plan', () => {
    void mount()
    expect(row()).toBeTruthy()
    expect(requiredTestValue(row()).textContent).toContain('Your plan')
  })

  it('switches to the last session and back, writing startFrom to the store', () => {
    void mount()
    choose('Your last session')
    expect(requiredTestValue(mocks.S).startFrom).toBe('last')
    void mount()
    expect(requiredTestValue(row()).textContent).toContain('Your last session')
    choose('Your plan')
    expect(requiredTestValue(mocks.S).startFrom).toBe('plan')
  })

  it('shows the warm-up carry-over subtitle', () => {
    void mount()
    act(() => {
      requiredTestValue(row()).click()
    })
    const box = document.createElement('div')
    document.body.appendChild(box)
    const sheetRoot = createRoot(box)
    act(() => sheetRoot.render(requiredTestValue(sheet)(() => {})))
    const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
      (button) => button.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Your last session',
    )
    expect(option?.querySelector<HTMLElement>('.lrow-s')?.textContent).toBe(
      'The reps you logged last time in that routine, carried over, and any warm-ups you set up yourself. With progression off, the weight too.',
    )
    act(() => sheetRoot.unmount())
    box.remove()
  })
})

describe('Settings: last time means (#770)', () => {
  const lastRow = () => [...host.querySelectorAll<HTMLElement>('.lrow')].find((r) => r.textContent.includes('Last time means'))
  const pick = (label: string|undefined) => {
    act(() => {
      requiredTestValue(lastRow()).click()
    })
    const box = document.createElement('div')
    document.body.appendChild(box)
    const sheetRoot = createRoot(box)
    act(() => sheetRoot.render(requiredTestValue(sheet)(() => {})))
    const option = [...box.querySelectorAll<HTMLButtonElement>('button.lrow')].find(
      (b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === label,
    )
    expect(option).toBeTruthy()
    act(() => {
      requiredTestValue(option).click()
    })
    act(() => sheetRoot.unmount())
    box.remove()
  }

  it('reads an older profile without the setting as this routine', () => {
    void mount()
    expect(requiredTestValue(lastRow()).textContent).toContain('This routine')
  })

  it('switches to any workout and back, writing lastFrom to the store', () => {
    void mount()
    pick('Any workout')
    expect(requiredTestValue(mocks.S).lastFrom).toBe('any')
    void mount()
    expect(requiredTestValue(lastRow()).textContent).toContain('Any workout')
    pick('This routine')
    expect(requiredTestValue(mocks.S).lastFrom).toBe('routine')
  })
})
