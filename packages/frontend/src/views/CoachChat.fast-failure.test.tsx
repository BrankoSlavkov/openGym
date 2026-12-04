/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A run that fails before the first status poll. A provider that refuses the connection fails
// the job in milliseconds, so by the time the chat asks for the status the job is already gone
// and the server's last outcome is `failed` / `provider`. The chat used to write a reply only
// when it had seen the job running and then gone, so these runs ended with no reply at all:
// three questions in a row, three silences. The real requests and poll run here; only the request
// layer is faked, answering the way the server does.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { requestPlan } from '../components/coach/coach-requests.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const FAILED = 'The Coach couldn’t run. The instance owner needs to check its setup.'
const routine = {
  id: 'r1',
  name: 'Day A',
  ex: [
    { id: '0001', sets: 3, reps: 10 },
    { id: '0002', sets: 3, reps: 10 },
  ],
}
const setUp = (routines: (typeof routine)[]) =>
  t.setUp({ S: t.profile({ routines, workouts: [{ id: 'w1', name: 'Push Day', d: '2026-09-01', entries: [] }] }) })
const cap = () => t.host.querySelector('.composer-cap')?.textContent

let server: t.CoachServer
let n: number, used: number, kind: string
beforeEach(() => {
  server = t.serveCoach(apiClient)
  n = 0
  used = 4
  // An earlier run that failed the same way: already answered, and must not be answered again.
  let last: unknown = { id: 'old', kind: 'review', outcome: 'failed', errorClass: 'provider', at: 1 }
  // A start bumps the day's count and the run fails at once, before anyone polls.
  const start = (as: string) => () => {
    used++
    kind = as
    last = { id: 'job' + ++n, kind, outcome: 'failed', errorClass: 'provider', at: Date.now() }
    return { job: { id: 'job' + n } }
  }
  server.on['/api/coach/review'] = start('review')
  server.on['/api/coach/plan'] = start('create')
  server.on['/api/coach/status'] = () => ({ ...t.IDLE, cap: { used, limit: 10 }, last })
})
afterEach(t.unmountChat)

describe('a Coach run that fails before the first poll', () => {
  it('“Review my training” gets the error reply, once, and the counter reads what the server counted', async () => {
    setUp([routine])
    await t.mountChat()
    expect(t.replies()).toHaveLength(0) // opening the chat answers nothing old

    await t.click(t.byText(/Review my training/))
    expect(t.chat().at(-1)).toMatchObject({ role: 'coach', kind: 'error', text: FAILED })
    expect(t.chat().at(-2)).toMatchObject({ role: 'user', kind: 'text' })
    expect(cap()).toBe('5 of 10 Coach runs used today')

    await t.settle()
    expect(t.replies()).toHaveLength(1) // written once, not on every poll

    await t.click(t.byText(/Review my training/))
    expect(t.replies()).toHaveLength(2)
    expect(cap()).toBe('6 of 10 Coach runs used today')
  })

  it('a message asking for a plan gets the error reply', async () => {
    setUp([]) // no routines: a message asks for a plan
    await t.mountChat()
    await t.send('Add more legs please')
    expect(t.chat().at(-2)).toMatchObject({ role: 'user', kind: 'text', text: 'Add more legs please' })
    expect(t.chat().at(-1)).toMatchObject({ role: 'coach', kind: 'error', text: FAILED })
    expect(kind).toBe('create')
  })

  it('the plan the intake asked for, failed before the chat opened, is answered when it opens', async () => {
    setUp([])
    await requestPlan({ goal: 'muscle' }) // the intake's last button, then nav('/coach')
    await t.mountChat()
    expect(t.replies()).toEqual([expect.objectContaining({ kind: 'error', text: FAILED })])
  })

  it('a status answer taken before the start and landing after it does not put back the old count', async () => {
    setUp([routine])
    // The chat's first poll is still on its way when the run is started: its snapshot is from
    // before the start, and it arrives after the refresh that follows the start.
    const gate = t.deferred()
    const answer = server.on['/api/coach/status']
    server.on['/api/coach/status'] = async (body) => {
      const snap = answer?.(body)
      server.on['/api/coach/status'] = (b) => answer?.(b)
      await gate.promise
      return snap
    }
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    expect(cap()).toBe('5 of 10 Coach runs used today')
    gate.resolve(null)
    await t.settle()
    expect(cap()).toBe('5 of 10 Coach runs used today')
    expect(t.replies()).toEqual([expect.objectContaining({ kind: 'error', text: FAILED })])
  })
})
