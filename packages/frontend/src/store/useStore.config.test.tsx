import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// /api/config is what tells a client whether the server offers the Coach (and guest mode).
// loadConfig() caches it for a boot; refreshConfig() always asks, because the admin may have
// switched the Coach on since boot.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

vi.mock('../lib/api.ts', () => ({ api: vi.fn() }))

import { api } from '../lib/api.ts'
import { useStore } from './useStore.ts'

beforeEach(() => {
  vi.mocked(api).mockReset()
  useStore.setState({ config: null })
})
afterEach(() => {
  useStore.setState({ config: null })
})

describe('server config', () => {
  it('loadConfig fetches once and then answers from the cache', async () => {
    vi.mocked(api).mockResolvedValue({ invite_only: true, allow_guest: false, coach: { enabled: true } })
    expect(await useStore.getState().loadConfig()).toEqual({
      invite_only: true,
      allow_guest: false,
      coach: { enabled: true },
    })
    expect(await useStore.getState().loadConfig()).toMatchObject({ coach: { enabled: true } })
    expect(api).toHaveBeenCalledTimes(1)
    expect(api).toHaveBeenCalledWith(
      '/api/config',
      expect.objectContaining({ method: 'GET', signal: expect.any(AbortSignal) }),
    )
  })

  it('refreshConfig always asks the server, so a Coach switched on after boot is seen', async () => {
    vi.mocked(api).mockResolvedValueOnce({ invite_only: true, allow_guest: false })
    await useStore.getState().loadConfig()
    expect(requiredTestValue(useStore.getState().config).coach).toBeUndefined()

    vi.mocked(api).mockResolvedValueOnce({
      invite_only: true,
      allow_guest: false,
      coach: { enabled: true, provider: 'anthropic' },
    })
    await useStore.getState().refreshConfig()
    expect(requiredTestValue(requiredTestValue(useStore.getState().config).coach).enabled).toBe(true)
    expect(api).toHaveBeenCalledTimes(2)
  })

  it('a sign-in re-asks only when the held copy was fetched without a session', async () => {
    // GET /api/config carries a `coach` key only for a session — the block, or null on an
    // instance with no Coach (api/server.js). So no key means the copy came back
    // unauthenticated, and coachAvailable() hangs every Coach entry point off that block.
    localStorage.clear()
    vi.mocked(api).mockResolvedValueOnce({ invite_only: false, allow_guest: true })
    await useStore.getState().loadConfig()
    expect(requiredTestValue(useStore.getState().config).coach).toBeUndefined()

    vi.mocked(api).mockResolvedValueOnce({
      invite_only: false,
      allow_guest: true,
      coach: { enabled: true, provider: 'compatible' },
    })
    useStore.getState().setUser({ id: 'u1', name: 'A' })
    await vi.waitFor(() => expect(requiredTestValue(requiredTestValue(useStore.getState().config).coach).enabled).toBe(true))
    expect(api).toHaveBeenCalledTimes(2)

    // A copy that carries the key was made for a session and is already the right answer.
    useStore.getState().setUser({ id: 'u1', name: 'A' })
    expect(api).toHaveBeenCalledTimes(2)

    // Including on an instance with no Coach at all, where the key is null — this is the case
    // that used to re-ask on every sign-in, and on every boot of a signed-in browser.
    useStore.setState({ config: { invite_only: false, allow_guest: true, coach: null } })
    useStore.getState().setUser({ id: 'u1', name: 'A' })
    expect(api).toHaveBeenCalledTimes(2)
    useStore.setState({ user: null })
    localStorage.clear()
  })

  it('replaces an in-flight config when another account signs in', async () => {
    localStorage.clear()
    useStore.setState({ user: { id: 'previous', name: 'Previous' }, config: { coach: null } })
    let finishOld: ((value: unknown) => void) | undefined
    vi.mocked(api).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finishOld = resolve
        }),
    )
    const oldRequest = useStore.getState().refreshConfig()
    vi.mocked(api).mockResolvedValueOnce({ coach: null, trainers: { on: true, roles: { trainer: false, lead: false } } })
    useStore.getState().setUser({ id: 'next', name: 'Next' })
    await vi.waitFor(() => expect(requiredTestValue(useStore.getState().config).trainers?.roles.trainer).toBe(false))
    requiredTestValue(finishOld)({ coach: null, trainers: { on: true, roles: { trainer: true, lead: true } } })
    await oldRequest
    expect(requiredTestValue(requiredTestValue(useStore.getState().config).trainers).roles).toEqual({ trainer: false, lead: false })
    expect(api).toHaveBeenCalledTimes(2)
    useStore.setState({ user: null })
  })

  it('two callers asking at once make one request', async () => {
    // Signing in re-asks and a caller awaits a refresh of its own right after it, so
    // both used to go out. It is one answer.
    vi.mocked(api).mockResolvedValue({ invite_only: false, allow_guest: true, coach: null })
    const [a, b] = await Promise.all([useStore.getState().refreshConfig(), useStore.getState().refreshConfig()])
    expect(api).toHaveBeenCalledTimes(1)
    expect(a).toEqual(b)

    // Not a cache, though: the next caller gets a fresh answer, which is the whole point of
    // refreshConfig — an admin can switch the Coach on while a phone sits on the setup screen.
    await useStore.getState().refreshConfig()
    expect(api).toHaveBeenCalledTimes(2)
  })

  it('an unreachable server leaves the cached config alone', async () => {
    useStore.setState({ config: { coach: { enabled: true } } })
    vi.mocked(api).mockRejectedValueOnce(new Error('offline'))
    expect(await useStore.getState().refreshConfig()).toBeNull()
    expect(requiredTestValue(requiredTestValue(useStore.getState().config).coach).enabled).toBe(true)
  })
})
