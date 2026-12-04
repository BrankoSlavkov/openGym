/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Console noise on a server without a Coach (round 1.4.5, P5). The chat is routed whenever the
// Coach module is on, and it started its status poll on mount, before it knew whether this server
// has a Coach at all: opened straight on #/coach (a reload, a bookmark), it asked once, got
// 503 (401 as a guest), and only then left for Home. Browsers print both as errors. The server's
// answers stay what they are; the app knows from /api/config not to ask. The real gate, poll and
// requests run here; only the request layer is faked.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import * as t from './coach-chat/chat-screen.test-util.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))

const STATUS = '/api/coach/status'
let server: t.CoachServer
const refreshConfig = vi.fn()
/** Opens the chat on a server whose config says `config`, and `next` when it is asked again. */
async function mount(
  config: Record<string, unknown>,
  { user = { id: 'u1' } as { id: string } | null, next = config } = {},
) {
  t.setUp({ user, config })
  refreshConfig.mockReset().mockImplementation(async () => {
    useStore.setState({ config: next } as never)
    return next
  })
  useStore.setState({ refreshConfig } as never)
  await t.mountChat()
}
const off = () => {
  throw t.refusal('the Coach is not set up on this instance', 'off', 503)
}

beforeEach(() => {
  server = t.serveCoach(apiClient)
})
afterEach(t.unmountChat)

describe('the chat opened on a server without a Coach', () => {
  it('signed in, the server said it has none: no status request, straight home', async () => {
    server.on[STATUS] = off
    await mount({ allow_guest: true, signed_in: true, coach: null })
    expect(server.count(STATUS)).toBe(0)
    expect(t.nav).toHaveBeenCalledWith('/home', { replace: true })
    expect(t.host.textContent).toBe('')
  })

  it('a guest asks nothing either (it would be a 401)', async () => {
    await mount({ allow_guest: true, signed_in: false }, { user: null })
    expect(server.calls).toEqual([])
    expect(t.nav).toHaveBeenCalledWith('/home', { replace: true })
  })

  it('a config that was made for nobody is asked again first, and still no status request', async () => {
    // No `coach` key: not an answer for this session.
    await mount({ allow_guest: true }, { next: { allow_guest: true, coach: null } })
    expect(refreshConfig).toHaveBeenCalledTimes(1)
    expect(server.count(STATUS)).toBe(0)
    expect(t.nav).toHaveBeenCalledWith('/home', { replace: true })
  })

  it('without the Coach’s own consent it goes to the intake instead', async () => {
    const S = t.profile()
    S.coach = { ...S.coach, consent: null }
    t.setUp({ S })
    await t.mountChat()
    expect(t.nav).toHaveBeenCalledWith('/coach/intake', { replace: true })
    expect(t.host.textContent).toBe('')
  })
})

describe('the chat on a server with a Coach', () => {
  const ON = { allow_guest: true, signed_in: true, coach: { enabled: true } }

  it('polls the status as before', async () => {
    await mount(ON)
    expect(server.count(STATUS)).toBe(1)
    expect(t.nav).not.toHaveBeenCalled()
    expect(refreshConfig).not.toHaveBeenCalled()
  })

  // An admin switched the Coach off since this app read the config: the poll is refused with 503
  // and code off. The refusal is swallowed as it always was, and the config is asked again, so
  // the chat learns the Coach is gone and leaves, where it used to collect a 503 a minute.
  it('a 503 "off" against a config that says on asks the config again, and the chat leaves once that says off', async () => {
    server.on[STATUS] = off
    await mount(ON, { next: { ...ON, coach: null } as never })
    expect(refreshConfig).toHaveBeenCalledTimes(1)
    expect(t.nav).toHaveBeenCalledWith('/home', { replace: true })
    expect(server.count(STATUS)).toBe(1)
  })

  // A server that keeps saying on in its config and off in its status (it should not happen, but
  // the app must not spin on it): one question per refused poll, and the chat stays.
  it('a 503 "off" from a server whose config still says on does not take the chat down', async () => {
    server.on[STATUS] = off
    await mount(ON)
    expect(refreshConfig).toHaveBeenCalledTimes(1)
    expect(t.nav).not.toHaveBeenCalled()
    expect(t.host.querySelector('.composer')).toBeTruthy()
  })

  it('any other failure of the poll leaves the config alone', async () => {
    server.on[STATUS] = () => {
      throw Object.assign(new Error('HTTP 502'), { status: 502, data: {} })
    }
    await mount(ON)
    expect(refreshConfig).not.toHaveBeenCalled()
  })
})
