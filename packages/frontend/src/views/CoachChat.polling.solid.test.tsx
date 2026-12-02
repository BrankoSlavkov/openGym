/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The chat's poll (components/coach/create-coach-status.solid.ts): how often it asks, that it stops
// with the screen, and that nothing of one account reaches the next (migration-plan.md, D6).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { interact, interactAsync } from '../test-mount.ts'
import { IDLE_MS, POLL_MS } from '../components/coach/create-coach-status.solid.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const STATUS = '/api/coach/status'
const JOB = { id: 'j1', kind: 'review', state: 'running', startedAt: 1 }
const review = (why = 'legs') => ({
  id: 'r1',
  kind: 'review',
  summary: 'a reading of the first account',
  changes: [{ id: 'b', type: 'add-routine', target: {}, before: null, after: { name: 'Legs', ex: [] }, why }],
})
let server: t.CoachServer
const asked = () => server.count(STATUS)
const elapse = async (ms: number) => {
  await interactAsync(() => vi.advanceTimersByTimeAsync(ms))
  await t.settle()
}
const signIn = async (user: { id: string } | null) => {
  interact(() => useStore.setState({ user, S: t.profile(), ...(user ? {} : { config: { coach: null } }) } as never))
  await t.settle()
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] })
  server = t.serveCoach(apiClient)
  t.setUp()
})
afterEach(() => {
  t.unmountChat()
  vi.useRealTimers()
})

describe('how often it asks', () => {
  it('once a minute when nothing runs, every three seconds while a job does', async () => {
    await t.mountChat()
    expect(asked()).toBe(1)
    await elapse(IDLE_MS - 1)
    expect(asked()).toBe(1)
    server.status = { ...t.IDLE, job: JOB }
    await elapse(1)
    expect(asked()).toBe(2)
    await elapse(POLL_MS)
    expect(asked()).toBe(3)
    server.status = { ...t.IDLE }
    await elapse(POLL_MS)
    expect(asked()).toBe(4)
    expect(t.replies()).toHaveLength(1) // it ended with nothing to change
    await elapse(IDLE_MS - 1)
    expect(asked()).toBe(4)
  })

  it('a job started here is followed at once, not at the next idle poll', async () => {
    server.on['/api/coach/review'] = () => {
      server.status = { ...t.IDLE, job: JOB }
      return { job: { id: 'j1' } }
    }
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    expect(asked()).toBe(2)
    expect(t.host.querySelector('.typing')).toBeTruthy()
    await elapse(POLL_MS)
    expect(asked()).toBe(3)
  })

  it('a poll that brings the same proposal leaves its card, and what is ticked, as they are', async () => {
    server.status = { ...t.IDLE, pending: review() }
    await t.mountChat()
    const box = t.host.querySelector('[role="checkbox"]')
    await t.click(box)
    expect(box?.getAttribute('aria-checked')).toBe('false')
    server.status = { ...t.IDLE, pending: review() } // the same, as a new object
    await elapse(IDLE_MS)
    expect(asked()).toBe(2)
    expect(t.host.querySelector('[role="checkbox"]')).toBe(box)
    expect(box?.getAttribute('aria-checked')).toBe('false')
  })
})

describe('an answer to a question', () => {
  it('is written and marked read once, however it comes back', async () => {
    let n = 0
    // Never cleared, and a little different the first few times (each copy asked again would ask
    // again for ever: the reply's refresh brings the next copy).
    server.on[STATUS] = () => ({
      ...t.IDLE,
      pending: { id: 'q1', kind: 'ask', answer: 'Two minutes.', n: Math.min(n++, 3) },
    })
    await t.mountChat()
    await elapse(IDLE_MS)
    await elapse(IDLE_MS)
    expect(asked()).toBeGreaterThan(2)
    expect(server.count('/api/coach/pending/resolve')).toBe(1)
    expect(t.replies()).toHaveLength(1)
  })
})

describe('it stops', () => {
  it('when the screen goes, also with an answer still on its way', async () => {
    const answer = t.deferred()
    await t.mountChat()
    server.on[STATUS] = () => answer.promise
    await elapse(IDLE_MS)
    expect(asked()).toBe(2)
    t.unmountChat()
    answer.resolve({ ...t.IDLE, job: JOB })
    await elapse(IDLE_MS * 3)
    expect(asked()).toBe(2)
    expect(t.replies()).toHaveLength(0)
  })

  it('on sign-out: no more requests, and the proposal is gone from the screen', async () => {
    server.status = { ...t.IDLE, pending: review() }
    await t.mountChat()
    expect(t.host.textContent).toContain('a reading of the first account')
    await signIn(null)
    await elapse(IDLE_MS * 3)
    expect(asked()).toBe(1)
    expect(t.host.textContent).not.toContain('a reading of the first account')
    expect(t.nav).toHaveBeenCalledWith('/home', { replace: true })
  })
})

describe('another account', () => {
  it('drops what was read, throws away a late answer, and polls afresh on its own clock', async () => {
    server.status = { ...t.IDLE, pending: review(), cap: { used: 9, limit: 10 } }
    await t.mountChat()
    const late = t.deferred()
    server.on[STATUS] = () => late.promise
    await elapse(IDLE_MS)
    expect(asked()).toBe(2)

    delete server.on[STATUS]
    server.status = { ...t.IDLE }
    await signIn({ id: 'u2' })
    expect(asked()).toBe(3)
    expect(t.host.textContent).not.toContain('a reading of the first account')
    expect(t.host.querySelector('.composer-cap')).toBeNull()

    late.resolve({ ...t.IDLE, pending: review(), job: JOB })
    await t.settle()
    expect(t.host.textContent).not.toContain('a reading of the first account')
    expect(t.host.querySelector('.typing')).toBeNull()
    await elapse(IDLE_MS)
    expect(asked()).toBe(4) // one loop, not two
  })

  it('a job the first account had running ends in nobody else’s thread', async () => {
    server.status = { ...t.IDLE, job: JOB }
    await t.mountChat()
    server.status = { ...t.IDLE }
    await signIn({ id: 'u2' })
    expect(asked()).toBe(2)
    expect(t.replies()).toHaveLength(0)
    expect(useStore.getState().S.coach?.timings).toEqual([])
  })

  it('a message still on its way writes nothing for the next account, and says nothing', async () => {
    const answer = t.deferred()
    server.on['/api/coach/review'] = () => answer.promise
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    await signIn({ id: 'u2' })
    answer.resolve({ job: { id: 'j1' } })
    await t.settle()
    expect(t.chat()).toHaveLength(1)
    expect(t.toast).not.toHaveBeenCalled()
  })

  it('a data-sharing question answered after the account changed sends nothing', async () => {
    server.on['/api/coach/disclosure'] = () => ({ provider: 'openai', host: 'api.openai.com', categories: [] })
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    const sheet = t.topSheet()
    await signIn({ id: 'u2' })
    await t.click(t.byText(/^Allow$/, sheet))
    expect(server.count('/api/coach/review')).toBe(0)
    expect(t.toast).not.toHaveBeenCalled()
  })
})
