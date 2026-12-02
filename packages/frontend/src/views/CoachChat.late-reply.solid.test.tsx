/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A late reply is never drawn for another account or another job (migration-plan.md, D6). The
// status is answered above the data layer here, which would drop an old account's answer by itself:
// only the poll's own check (create-coach-status `late`) stands between a reply and the screen.
import { createRoot } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { interact } from '../test-mount.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import * as requests from '../components/coach/coach-requests.ts'
import { createCoachStatus, type CoachStatusView } from '../components/coach/create-coach-status.solid.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
vi.mock('../components/coach/coach-requests.ts', async (orig) => ({
  ...(await orig<object>()),
  readCoachStatus: vi.fn(),
}))

type Answer = Awaited<ReturnType<typeof requests.readCoachStatus>>
const read = vi.mocked(requests.readCoachStatus)
const status = (over: object = {}) => ({ ...t.IDLE, ...over }) as Answer
const JOB = { id: 'j2', kind: 'review', state: 'running', startedAt: 1 }
const OLD = {
  pending: { id: 'old', kind: 'review', summary: 'a reading from before', changes: [] },
  cap: { used: 9, limit: 10 },
}
const signIn = async (id: string | null) => {
  interact(() => useStore.setState({ user: id ? { id } : null, S: t.profile() } as never))
  await t.settle()
}

let server: t.CoachServer
beforeEach(() => {
  server = t.serveCoach(apiClient)
  t.setUp({ S: t.profile({ routines: [{ id: 'r', name: 'Push', ex: [] }] }) })
  read.mockReset().mockImplementation(async () => status())
})
afterEach(t.unmountChat)

describe('another account: the poll', () => {
  let poll: CoachStatusView
  let stop: () => void
  const start = async () => {
    const late = t.deferred<Answer>()
    read.mockImplementationOnce(() => late.promise)
    stop = createRoot((dispose) => {
      poll = createCoachStatus(() => !!useStore.getState().user)
      return dispose
    })
    await t.settle()
    return late
  }
  afterEach(() => stop())

  it('a reply to the account that left is dropped, with nobody signed in', async () => {
    const late = await start()
    useStore.setState({ user: null } as never)
    late.resolve(status(OLD))
    await t.settle()
    expect(poll.pending()).toBeNull()
    expect(poll.cap()).toBeNull()
  })

  it('also for the same account signed out and back in, where comparing ids would let it through', async () => {
    const late = await start()
    useStore.setState({ user: null } as never)
    useStore.setState({ user: { id: 'u1' } } as never)
    late.resolve(status(OLD))
    await t.settle()
    expect(poll.pending()).toBeNull()
  })
})

describe('another account: the chat', () => {
  const REVIEW = '/api/coach/review'

  it('starts over: the draft, the proposal and a request on its way stay behind', async () => {
    const answer = t.deferred()
    server.on[REVIEW] = () => answer.promise
    read.mockImplementationOnce(async () => status({ cap: OLD.cap }))
    await t.mountChat()
    interact(() => typeInto(t.textarea(), 'my knee hurts'))
    await t.click(t.byText(/Review my training/))
    expect(t.byText(/Review my training/)).toBeFalsy()
    await signIn('u2')
    expect(t.textarea().value).toBe('')
    expect(t.host.querySelector('.composer-cap')).toBeNull()
    expect(t.byText(/Review my training/)).toBeTruthy() // not busy with the first one's request
    answer.resolve({ job: { id: 'j1' } })
    await t.settle()
    expect(t.chat()).toHaveLength(1)
  })

  it('an error of a request from before a sign-out and back in is not shown', async () => {
    const answer = t.deferred()
    server.on[REVIEW] = () => answer.promise
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    await signIn(null)
    await signIn('u1')
    answer.resolve({ job: { id: 'j1' } })
    await t.settle()
    expect(t.toast).not.toHaveBeenCalled()
    expect(t.chat()).toHaveLength(1)
  })

  it('closes the sheets of the one before, and a confirm left open does nothing', async () => {
    const log = [{ id: 'l1', kind: 'review', at: 1, summary: 'a kept reading', decisions: [] }]
    const S = t.profile()
    useStore.setState({ S: { ...S, coach: { ...S.coach, log } } } as never)
    read.mockImplementationOnce(async () => status(OLD))
    await t.mountChat()
    await t.click(t.byText(/Dismiss all/))
    const confirm = t.topSheet()
    await t.click(t.host.querySelector('[aria-label="More"]'))
    await t.click(t.byText(/Everything the Coach proposed/, t.topSheet()))
    const history = t.topSheet()
    expect(history.textContent).toContain('suggestions')
    await signIn('u2')
    expect(history.textContent).toBe('')
    expect(useUI.getState().sheets).toHaveLength(1) // the confirm, which names nothing of anyone's
    await t.click(t.byText(/^Dismiss$/, confirm))
    expect(useStore.getState().S.coach?.log).toEqual([])
    expect(server.count('/api/coach/pending/resolve')).toBe(0)
  })
})

describe('another job', () => {
  it('a reply from before it started is neither drawn nor written into the thread', async () => {
    server.on['/api/coach/review'] = () => ({ job: { id: 'j2' } })
    const late = t.deferred<Answer>()
    read.mockImplementationOnce(() => late.promise)
    read.mockImplementation(async () => status({ job: JOB }))
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    expect(t.host.querySelector('.typing')).toBeTruthy()
    late.resolve(status({ pending: { id: 'q0', kind: 'ask', answer: 'An answer from before' } }))
    await t.settle()
    expect(t.host.querySelector('.typing')).toBeTruthy()
    expect(t.host.textContent).not.toContain('An answer from before')
    expect(t.replies()).toEqual([])
    expect(requiredTestValue(t.chat().at(-1)).role).toBe('user')
  })
})
