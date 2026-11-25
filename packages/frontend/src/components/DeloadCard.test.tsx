import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Deload weeks on Home (lib/deload-cycle.js): this week's, next week's, and the suggestion.
import React, { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import type { AppState } from '../lib/domain-types.ts'

globalThis["IS_REACT_ACT_ENVIRONMENT"] = true
const mocks = vi.hoisted(() => {
  const state = { S: null as import('../lib/domain-types.ts').AppState | null ,
snapshot: () => ({
    S: state.S,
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
  return { useStore }
})
vi.mock('../lib/format.ts', async (orig) => ({ ...(await orig<typeof import('../lib/format.ts')>()), todayISO: () => '2026-11-04' }))
const { DeloadCard } = await import('./DeloadCard.tsx')

let host: HTMLElementTagNameMap['div'], root: import('react-dom/client').Root
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})
afterEach(() => {
  void act(() => root.unmount())
  host.remove()
})
const mount = (S: AppState|null) => {
  mocks.S = S
  void act(() => root.render(<DeloadCard S={requiredTestValue(S)} />))
}
const press = (label: string) =>
  act(() => requiredTestValue([...host.querySelectorAll('button')].find((b) => b.textContent.includes(label))).click())

describe('DeloadCard', () => {
  it('says nothing without a deload or a reason for one', () => {
    mount({ weekStart: 1, workouts: [] })
    expect(host.innerHTML).toBe('')
  })
  it('shows this week as a deload, and Not this week takes it out', () => {
    mount({ weekStart: 1, workouts: [], deloadCycle: { every: 4, from: '2026-10-12' } })
    expect($(host, '[data-deload]').dataset.deload).toBe('now')
    void press('Not this week')
    expect(requiredTestValue(requiredTestValue(mocks.S).deloadCycle).skip).toEqual(['2026-11-02'])
  })
  it('shows next week coming, and pushes it back a week', () => {
    mount({ weekStart: 1, workouts: [], deloadCycle: { every: 4, from: '2026-10-19' } })
    expect($(host, '[data-deload]').dataset.deload).toBe('next')
    void press('Push it back a week')
    expect(requiredTestValue(requiredTestValue(mocks.S).deloadCycle).shift).toEqual(['2026-11-09'])
  })
})
