/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The MCP connector's sign-in through src/data/ (connector.solid.ts): the request by its id, and the
// answer, yes with what it may see or no.
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { apiClient } from '../lib/api-client.ts'
import { useStore } from '../store/useStore.ts'
import { answerConnector, getConnectorRequest } from './index.solid.ts'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
const request = vi.mocked(apiClient)

beforeEach(() => {
  request.mockReset()
  useStore.setState({ user: { id: 'u1' } })
})
afterEach(() => useStore.setState({ user: null }))

it('reads the request with its id in the address, once per id', async () => {
  const asked = { client: 'Claude', redirectHost: 'claude.ai', loopback: false }
  request.mockResolvedValue(asked)
  await expect(getConnectorRequest('a b')).resolves.toEqual(asked)
  await expect(getConnectorRequest('a b')).resolves.toEqual(asked)
  expect(request).toHaveBeenCalledTimes(1)
  expect(request).toHaveBeenCalledWith(
    '/api/oauth/request?id=a%20b',
    expect.objectContaining({ method: 'GET', signal: expect.any(AbortSignal) }),
  )
})

it('approves with the scopes and days, and denies with the id only', async () => {
  request.mockResolvedValue({ redirect: 'https://claude.ai/cb' })
  const scopes = { workouts: 'view', plans: 'off' } as const
  await expect(answerConnector({ id: 'r1', yes: true, scopes, days: 30 })).resolves.toEqual({
    redirect: 'https://claude.ai/cb',
  })
  expect(request).toHaveBeenLastCalledWith('/api/oauth/approve', {
    method: 'POST',
    body: JSON.stringify({ id: 'r1', scopes, days: 30 }),
  })
  await answerConnector({ id: 'r1', yes: false })
  expect(request).toHaveBeenLastCalledWith('/api/oauth/deny', { method: 'POST', body: '{"id":"r1"}' })
})
