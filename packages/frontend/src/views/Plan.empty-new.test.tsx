import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Home's "Build my own plan" lands on the Schedule. With no routines it said "Make one, or grab the
// starter plan" and only offered the starter plan: the way to make one was a tab away (QA 1.4.5).
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Plan from './Plan.tsx'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true

const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null, nav: null as null | import('vite-plus/test').Mock<((...args: unknown[]) => unknown)> ,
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
vi.mock('../router/hooks.tsx', () => ({
  useNavigate:
    () =>
    (...a: Parameters<NonNullable<typeof mocks.nav>>) =>
      requiredTestValue(mocks.nav)(...a),
}))
vi.mock('../sheets.tsx', () => ({ starterPlanSheet: vi.fn(), dayAssignSheet: vi.fn() }))

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  mocks.nav = vi.fn()
  mocks.S = { unit: 'kg', workouts: [], exWeights: {}, week: {}, dayPlan: {}, routines: [] }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})

describe('Plan with no routines', () => {
  it("offers New routine right in the empty state, and it opens the new routine's editor", () => {
    void act(() => root.render(<Plan />))
    const empty = host.querySelector<HTMLElement>('.plan-empty')
    const labels = [...requiredTestValue(empty).querySelectorAll<HTMLButtonElement>('button')].map((b) => b.textContent.trim())
    expect(labels).toEqual(['Load starter plan', 'New routine'])
    void act(() => [...requiredTestValue(empty).querySelectorAll<HTMLButtonElement>('button')][1].click())
    expect(requiredTestValue(requiredTestValue(mocks.S).routines).length).toBe(1)
    expect(requiredTestValue(requiredTestValue(mocks.S).routines)[0].ex).toEqual([])
    expect(mocks.nav).toHaveBeenCalledWith('/plan/r/' + requiredTestValue(requiredTestValue(mocks.S).routines)[0].id)
  })
})
