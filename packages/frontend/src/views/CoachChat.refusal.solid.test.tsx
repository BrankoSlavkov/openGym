/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// When the server refuses a Coach request at enqueue it answers with its own words and the
// refusal's class beside them: { error: 'the Coach is already thinking about your training',
// code: 'busy' }. The class picks the app's own line (JOB_ERRORS); a class with no line of its own
// keeps the server's words. Also what a request carries, and when it goes out.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { apiClient } from '../lib/api-client.ts'
import { JOB_ERRORS } from '../lib/coach-errors.ts'
import { useStore } from '../store/useStore.ts'
import { interact } from '../test-mount.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
vi.mock('../lib/routine-library.ts', () => ({ routineHits: async () => [] }))

const ASK = '/api/coach/ask'
const REVIEW = '/api/coach/review'
let server: t.CoachServer
const refuse = (error: unknown) => () => {
  throw error
}
const ask = () => server.calls.find((c) => c.path === ASK)
const asksFirst = () => {
  server.on['/api/coach/disclosure'] = () => ({ provider: 'openai', host: 'api.openai.com', categories: [] })
}
const running = (done: boolean) => ({
  id: 'a1',
  cur: 0,
  entries: [{ id: '0025', target: { mode: 'reps' as const }, sets: [{ w: 80, r: 5, done }] }],
})

beforeEach(async () => {
  server = t.serveCoach(apiClient)
  t.setUp({ S: t.profile({ routines: [{ id: 'r1', name: 'Full body', ex: [] }] }) })
})
afterEach(t.unmountChat)

describe('a typed message', () => {
  it('is a question for the Coach, answered in words, not a review of the whole plan', async () => {
    await t.mountChat()
    await t.send('Quanto recupero tra le serie?')
    expect(ask()?.body).toEqual({ text: 'Quanto recupero tra le serie?', routines: [] })
    expect(server.count(REVIEW)).toBe(0)
    expect(t.chat().at(-1)).toMatchObject({ role: 'user', kind: 'text', text: 'Quanto recupero tra le serie?' })
    expect(t.textarea().value).toBe('')
  })

  it('about a proposed plan refines it', async () => {
    server.status = { ...t.IDLE, pending: { id: 'p', kind: 'create', bundle: { routines: [] } } }
    await t.mountChat()
    await t.send('fewer squats')
    expect(server.calls.find((c) => c.path === '/api/coach/plan')?.body).toEqual({ refine: 'fewer squats' })
    expect(ask()).toBeUndefined()
  })

  it('is busy at once, goes out once however often it is sent, and is in the thread once it was taken', async () => {
    const answer = t.deferred()
    server.on[ASK] = () => answer.promise
    await t.mountChat()
    await t.send('x')
    expect(t.host.querySelector<HTMLButtonElement>('.composer .send')?.disabled).toBe(true)
    expect(t.byText(/Review my training/)).toBeFalsy()
    expect(t.textarea().value).toBe('x')
    interact(() =>
      t.textarea().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })),
    )
    await t.settle()
    expect(server.count(ASK)).toBe(1)
    expect(t.chat()).toHaveLength(1)
    answer.resolve({ job: { id: 'j1' } })
    await t.settle()
    expect(t.chat()).toHaveLength(2)
    expect(t.byText(/Review my training/)).toBeTruthy()
  })
})

describe('a request the server refuses', () => {
  it("from the composer, toasts the app's line for its class, not the server's words", async () => {
    server.on[ASK] = refuse(t.refusal('the Coach is already thinking about your training', 'busy'))
    await t.mountChat()
    await t.send('x')
    expect(t.toast).toHaveBeenCalledWith(JOB_ERRORS.busy)
    expect(t.textarea().value).toBe('x')
  })

  it("whose class has no line of its own keeps the server's words", async () => {
    server.on[ASK] = refuse(t.refusal('this Coach account is shared; ask the owner', 'shared'))
    await t.mountChat()
    await t.send('x')
    expect(t.toast).toHaveBeenCalledWith('this Coach account is shared; ask the owner')
  })

  it("from a quick action, toasts the app's line for its class too", async () => {
    server.on[REVIEW] = refuse(t.refusal('the Coach took a rest', 'cap'))
    await t.mountChat()
    await t.click(t.byText(/Review my training/))
    expect(t.toast).toHaveBeenCalledWith(JOB_ERRORS.cap)
    expect(t.chat()).toHaveLength(1)
  })

  it('with no class at all (a network failure) still shows what went wrong', async () => {
    server.on[ASK] = refuse(new Error('Network unreachable'))
    await t.mountChat()
    await t.send('x')
    expect(t.toast).toHaveBeenCalledWith('Network unreachable')
  })
})

describe('the data-sharing question', () => {
  it('"Not now" is an answer: nothing sent, no toast, no chat line, the text stays', async () => {
    asksFirst()
    await t.mountChat()
    await t.send('look at my squats')
    const sheet = t.topSheet()
    expect(sheet.textContent).toContain('Send your training to OpenAI?')
    expect(ask()).toBeUndefined()
    await t.click(t.byText(/^Not now$/, sheet))
    expect(ask()).toBeUndefined()
    expect(t.toast).not.toHaveBeenCalled()
    expect(t.chat()).toHaveLength(1)
    expect(t.textarea().value).toBe('look at my squats')
  })

  it('what goes along is the workout as it is after "Allow", not when the message was sent', async () => {
    asksFirst()
    useStore.setState((s) => ({ S: { ...s.S, active: running(false) } }) as never)
    await t.mountChat()
    await t.send('one more set?')
    useStore.setState((s) => ({ S: { ...s.S, active: running(true) } }) as never)
    await t.click(t.byText(/^Allow$/, t.topSheet()))
    const body = requiredTestValue(ask()).body as { today: { entries: { sets: { done: boolean }[] }[] } }
    expect(body.today.entries[0]?.sets[0]?.done).toBe(true)
  })
})
