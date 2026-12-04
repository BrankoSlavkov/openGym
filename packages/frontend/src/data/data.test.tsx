/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { memoryHistory } from '@solidjs/router'
import { Loading } from '@solidjs/web'
import { createMemo, createSignal } from 'solid-js'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { createAppRouter } from '../router/app-routes.ts'
import { useStore } from '../store/useStore.ts'
import { interact, mountRoot } from '../test-mount.ts'
import { createCalendarCompletionPreference, getCalendar, listTokens, revokeToken } from './index.solid.ts'

vi.mock('../lib/api-client.ts', () => ({
  apiClient: vi.fn(),
}))

const request = vi.mocked(apiClient)

beforeEach(() => {
  request.mockReset()
  useStore.setState({ user: { id: 'first' } })
})

afterEach(() => useStore.setState({ user: null }))

it('loads a query in a screen and refreshes affected reads after a successful action', async () => {
  let saved = [{ id: 'old', name: 'Calendar feed' }]
  let finish!: () => void
  request.mockImplementation(async (url, options) => {
    if (url === '/api/tokens' && options?.method === 'GET') return { tokens: saved }
    if (url === '/api/calendar' && options?.method === 'GET') return { on: !!saved.length }
    if (url === '/api/tokens/revoke' && options?.method === 'POST') {
      await new Promise<void>((resolve) => (finish = resolve))
      saved = []
      return { ok: true }
    }
    throw new Error(`Unexpected request: ${options?.method} ${url}`)
  })

  function TokenList() {
    const tokens = createMemo(() => listTokens())
    return (
      <>
        <output>
          {tokens()
            .tokens?.map((token) => token.name)
            .join(', ') || 'No tokens'}
        </output>
        <button onClick={() => void revokeToken('old')}>Revoke</button>
      </>
    )
  }

  const Router = createAppRouter(memoryHistory('/home'))
  const host = document.createElement('div')
  const root = mountRoot(host)
  try {
    root.render(() => (
      <Router>
        {() => (
          <Loading fallback="Loading">
            <TokenList />
          </Loading>
        )}
      </Router>
    ))
    await vi.waitFor(() => expect(host.querySelector('output')?.textContent).toBe('Calendar feed'))
    expect(request).toHaveBeenCalledWith('/api/tokens', expect.objectContaining({ signal: expect.any(AbortSignal) }))
    await expect(getCalendar()).resolves.toEqual({ on: true })

    interact(() => host.querySelector('button')?.click())
    expect(request).toHaveBeenNthCalledWith(
      3,
      '/api/tokens/revoke',
      expect.objectContaining({ method: 'POST', body: '{"id":"old"}' }),
    )
    expect(host.querySelector('output')?.textContent).toBe('Calendar feed')
    finish()
    await vi.waitFor(() => expect(host.querySelector('output')?.textContent).toBe('No tokens'))
    await expect(getCalendar()).resolves.toEqual({ on: false })
    expect(request).toHaveBeenCalledTimes(5)
  } finally {
    root.unmount()
  }
})

it('keeps cached reads for the same account and clears them on replacement and sign-out', async () => {
  const first = { tokens: [{ id: 'first-token' }] }
  const second = { tokens: [{ id: 'second-token' }] }
  request.mockResolvedValueOnce(first).mockResolvedValueOnce(second)

  await expect(listTokens()).resolves.toEqual(first)
  useStore.setState({ user: { id: 'first' } })
  await expect(listTokens()).resolves.toEqual(first)
  expect(request).toHaveBeenCalledTimes(1)

  useStore.setState({ user: { id: 'second' } })
  await expect(listTokens()).resolves.toEqual(second)
  useStore.setState({ user: null })
  const signedOut = { tokens: [] }
  request.mockResolvedValueOnce(signedOut)
  await expect(listTokens()).resolves.toEqual(signedOut)
  expect(request).toHaveBeenCalledTimes(3)
})

it('aborts an in-flight read and discards its late response after the account changes', async () => {
  let finish!: (result: unknown) => void
  request.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  const oldRead = listTokens()
  const signal = request.mock.calls[0]?.[1]?.signal
  const aborted = expect(oldRead).rejects.toMatchObject({ name: 'AbortError' })

  useStore.setState({ user: { id: 'second' } })
  expect(signal?.aborted).toBe(true)
  await aborted
  const fresh = { tokens: [{ id: 'second-token' }] }
  request.mockResolvedValueOnce(fresh)
  await expect(listTokens()).resolves.toEqual(fresh)

  finish({ tokens: [{ id: 'first-token' }] })
  await expect(listTokens()).resolves.toEqual(fresh)
  expect(request).toHaveBeenCalledTimes(2)
})

it('rolls an optimistic calendar toggle back when the write fails', async () => {
  let rejectSave!: (error: Error) => void
  const error = new Error('Could not save the calendar')
  const showError = vi.fn()
  request.mockResolvedValueOnce({ done: false })
  request.mockReturnValueOnce(new Promise((_, reject) => (rejectSave = reject)))

  function CalendarPreference() {
    const preference = createCalendarCompletionPreference()
    return (
      <button disabled={preference.pending()} onClick={() => void preference.set(true).catch(showError)}>
        {preference.done() ? 'Include completed workouts' : 'Upcoming workouts only'}
      </button>
    )
  }

  const Router = createAppRouter(memoryHistory('/settings/connections'))
  const host = document.createElement('div')
  const root = mountRoot(host)
  try {
    root.render(() => (
      <Router>
        {() => (
          <Loading fallback="Loading">
            <CalendarPreference />
          </Loading>
        )}
      </Router>
    ))
    await vi.waitFor(() => expect(host.textContent).toBe('Upcoming workouts only'))
    interact(() => host.querySelector('button')?.click())
    await vi.waitFor(() => expect(host.textContent).toBe('Include completed workouts'))
    expect(host.querySelector('button')?.disabled).toBe(true)

    rejectSave(error)
    await vi.waitFor(() => expect(host.textContent).toBe('Upcoming workouts only'))
    expect(host.querySelector('button')?.disabled).toBe(false)
    expect(showError).toHaveBeenCalledWith(error)
    expect(request).toHaveBeenCalledTimes(2)
  } finally {
    root.unmount()
  }
})

// A core action() held these back until its request was answered: "busy" showed only at the end, so
// the button could be pressed twice (found in D6).
it('shows what a screen writes just before a write at once, not when its request is answered', async () => {
  let finish!: () => void
  request.mockReturnValueOnce(new Promise((resolve) => (finish = () => resolve({ ok: true }))))

  function Revoke() {
    const [busy, setBusy] = createSignal(false)
    const name = useStore.select((s) => s.user?.name)
    const revoke = async () => {
      setBusy(true)
      useStore.setState({ user: { id: 'first', name: 'Ana' } })
      await revokeToken('old')
      setBusy(false)
    }
    return (
      <button disabled={busy()} onClick={() => void revoke()}>
        {name()}
      </button>
    )
  }

  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  try {
    root.render(() => <Revoke />)
    const button = host.querySelector('button')
    button?.click()
    await new Promise((r) => setTimeout(r))
    expect(request).toHaveBeenCalledTimes(1)
    expect(button?.disabled).toBe(true)
    expect(button?.textContent).toBe('Ana')
    finish()
    await vi.waitFor(() => expect(button?.disabled).toBe(false))
  } finally {
    root.unmount()
    host.remove()
  }
})
