/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import { api } from '../lib/api.ts'
import { apiClient } from '../lib/api-client.ts'
import { getAdminUser, disableAdminUser, getAdminUsers } from './admin.solid.ts'
import { listAdminShared } from './community.solid.ts'
import { readFresh } from './session.solid.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn() }))
vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
const request = vi.mocked(api)
const fetchOperation = vi.mocked(apiClient)

beforeEach(() => {
  request.mockReset()
  fetchOperation.mockReset()
  useStore.setState({ user: { id: 'fixture-admin' } })
})
afterEach(() => useStore.setState({ user: null }))

it('reloads the user list after changing access, with the selected account and disabled flag', async () => {
  request
    .mockResolvedValueOnce({ users: [] })
    .mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce({
      users: [{ id: 'fixture-member', disabled: true }],
    })
  await expect(readFresh(getAdminUsers)).resolves.toEqual({ users: [] })
  await disableAdminUser({ id: 'fixture-member', disabled: true })
  expect(request).toHaveBeenNthCalledWith(2, '/api/admin/user/disable', {
    method: 'POST',
    body: '{"id":"fixture-member","disabled":true}',
  })
  await expect(readFresh(getAdminUsers)).resolves.toEqual({ users: [{ id: 'fixture-member', disabled: true }] })
})

it('makes a new audited request for each opening of the private record', async () => {
  const ctl = new AbortController()
  request.mockResolvedValue({ user: { id: 'fixture member' } })
  await getAdminUser('fixture member', ctl.signal)
  await getAdminUser('fixture member', ctl.signal)
  expect(request).toHaveBeenCalledTimes(2)
  expect(request).toHaveBeenCalledWith('/api/admin/user?id=fixture%20member', { signal: ctl.signal })
})

it('always fetches fresh moderation results and preserves the reported filter', async () => {
  fetchOperation.mockResolvedValue({ items: [] })
  await readFresh(listAdminShared, { reported: '1' })
  await readFresh(listAdminShared, { reported: '1' })
  expect(fetchOperation).toHaveBeenCalledTimes(2)
  expect(fetchOperation).toHaveBeenCalledWith(
    '/api/admin/shared?reported=1',
    expect.objectContaining({ method: 'GET' }),
  )
})
