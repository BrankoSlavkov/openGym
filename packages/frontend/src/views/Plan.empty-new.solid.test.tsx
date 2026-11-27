/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Home's "Build my own plan" lands on the Schedule. With no routines it said "Make one, or grab the
// starter plan" and only offered the starter plan: the way to make one was a tab away (QA 1.4.5).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Plan from './Plan.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: null as import('../lib/domain-types.ts').AppState | null,
    nav: null as null | import('vite-plus/test').Mock<(...args: unknown[]) => unknown>,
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
  const useStore = (selector?: (state: ReturnType<typeof mocks.snapshot>) => unknown) =>
    selector ? selector(mocks.snapshot()) : mocks.snapshot()
  useStore.getState = mocks.snapshot
  useStore.select = (sel: (state: ReturnType<typeof mocks.snapshot>) => unknown) => () => sel(mocks.snapshot())
  return { useStore, DEF: { reminder: { time: '17:30' } }, hasData: () => false }
})
vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: (...a: unknown[]) => mocks.nav?.(...a) }))

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  mocks.nav = vi.fn()
  mocks.S = { unit: 'kg', workouts: [], exWeights: {}, week: {}, dayPlan: {}, routines: [] }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

describe('Plan with no routines', () => {
  it("offers New routine right in the empty state, and it opens the new routine's editor", () => {
    void interact(() => root.render(() => <Plan />))
    const empty = host.querySelector<HTMLElement>('.plan-empty')
    const labels = [...requiredTestValue(empty).querySelectorAll<HTMLButtonElement>('button')].map((b) =>
      b.textContent.trim(),
    )
    expect(labels).toEqual(['Load starter plan', 'New routine'])
    void interact(() => [...requiredTestValue(empty).querySelectorAll<HTMLButtonElement>('button')][1].click())
    expect(requiredTestValue(requiredTestValue(mocks.S).routines).length).toBe(1)
    expect(requiredTestValue(requiredTestValue(mocks.S).routines)[0].ex).toEqual([])
    expect(mocks.nav).toHaveBeenCalledWith('/plan/r/' + requiredTestValue(requiredTestValue(mocks.S).routines)[0].id)
  })
})
