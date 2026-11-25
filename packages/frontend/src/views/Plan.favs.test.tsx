import { legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Favourite routines (#327): the starred ones lead Plan's routine list under Favourites, once each.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Plan, { PLAN_VIEW_KEY as KEY } from './Plan.tsx'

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
  }),
}

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) => (selector ? selector(mocks.snapshot()) : mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => () => {} }))
vi.mock('../sheets.tsx', () => ({
  starterPlanSheet: vi.fn(),
  dayAssignSheet: vi.fn(),
}))

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.S = {
    unit: 'kg',
    workouts: [],
    exWeights: {},
    week: {},
    dayPlan: {},
    routines: [
      { id: 'r1', name: 'Push', emoji: legacyMissingEmoji, ex: [] },
      { id: 'r2', name: 'Pull', emoji: legacyMissingEmoji, ex: [], fav: true, folder: 'Block A' },
      { id: 'r3', name: 'Legs', emoji: legacyMissingEmoji, ex: [] },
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

const mount = () => {
  localStorage.setItem(KEY, 'routines')
  void act(() => root.render(<Plan />))
}

describe('Plan: favourite routines', () => {
  it('lists the starred routine first under Favourites, and not again in its folder', () => {
    mount()
    const favs = host.querySelector<HTMLElement>('[data-favs]')
    expect(favs).toBeTruthy()
    expect(requiredTestValue(favs).textContent).toContain('Pull')
    const names = [...host.querySelectorAll<HTMLElement>('.plan-routine .tt')].map((n) => n.textContent)
    expect(names.filter((n) => n === 'Pull')).toHaveLength(1)
    expect(names.indexOf('Pull')).toBeLessThan(names.indexOf('Push'))
    expect(host.textContent).not.toContain('Block A')
  })
})
