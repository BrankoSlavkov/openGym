/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The demo Coach's failure state, end to end, with DEMO forced on, so the chain under test is
// exactly what the GitHub Pages build ships: a builder throws inside lib/coach-demo.ts's timer →
// demoStatus() reports `lastError` → the poll hands it over → the job-ended effect writes an error
// line into the thread, and the next request is taken rather than 409'd. Before the catch in
// coach-demo.ts the job stayed 'running' for ever and the demo Coach was bricked until the page was
// reloaded.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
// Loaded up front: the requests import it on first use, and a cold load is file I/O, which the
// microtasks `settle` waits for do not cover.
import '../lib/coach-demo.ts'
import { requiredTestValue } from '../test-required.ts'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { interactAsync } from '../test-mount.ts'
import { POLL_MS } from '../components/coach/create-coach-status.solid.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
vi.mock('../lib/demo.ts', () => ({ DEMO: true, DEMO_SEEDED: 'gym_demo_seeded_v1', REPO: '' }))

const DELAY = 2200 // coach-demo.ts's thinking time
const elapse = async (ms: number) => {
  await interactAsync(() => vi.advanceTimersByTimeAsync(ms))
  await t.settle()
}

// A workout the chat can list (it reads `d` and `name` only) but the debrief builder cannot
// read: `entries` throws the moment buildDebrief touches it, inside the demo's timer. Not
// enumerable, so saving the profile does not touch it.
const brokenWorkout = () =>
  Object.defineProperty({ id: 'w1', name: 'Push Day', d: '2026-09-01', entries: [] }, 'entries', {
    enumerable: false,
    get(): never {
      throw new Error('boom')
    },
  })

beforeEach(() => {
  // Only what the demo and the poll use. Module loading stays on real clocks.
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
})
afterEach(() => {
  t.unmountChat()
  vi.useRealTimers()
})

describe('the demo Coach failing inside its timer', () => {
  it('ends as an error line in the thread, and the next request is taken', async () => {
    const server = t.serveCoach(apiClient)
    t.setUp()
    useStore.setState((s) => ({ S: { ...s.S, workouts: [brokenWorkout()] } }) as never)
    await t.mountChat()

    await t.click(t.byText(/Last workout/))
    expect(t.toast).not.toHaveBeenCalled() // the request was accepted
    expect(t.chat().at(-1)).toMatchObject({ role: 'user', kind: 'text', text: 'How did my Push Day session go?' })
    const lines = t.chat().length

    await elapse(DELAY) // the builder throws in here
    await elapse(POLL_MS) // the poll sees the job gone
    expect(t.chat()).toHaveLength(lines + 1)
    expect(t.chat().at(-1)).toMatchObject({
      role: 'coach',
      kind: 'error',
      text: 'The Coach couldn’t read your training data.',
    })
    // The effect ran once, as for a real job.
    expect(requiredTestValue(useStore.getState().S.coach).timings).toHaveLength(1)

    // Not bricked: a second ask goes through instead of "already thinking".
    await t.click(t.byText(/Last workout/))
    expect(t.toast).not.toHaveBeenCalled()
    expect(t.chat().at(-1)).toMatchObject({ role: 'user', kind: 'text' })
    await elapse(DELAY)
    await elapse(POLL_MS) // drain it, so nothing is left running
    expect(server.calls).toEqual([]) // the demo asks no server
  })
})
