// @vitest-environment happy-dom
import { query } from '@solidjs/router'
import { afterEach, expect, it, vi } from 'vite-plus/test'
import { getShared, listShared, withdrawShared } from './community.ts'
import { apiClient } from '../lib/api-client.ts'
import { DEF, useStore } from '../store/useStore.ts'
import { interact, mountRoot } from '../test-mount.ts'
import AvatarShareRow from '../views/community/AvatarShareRow.tsx'

vi.mock('../lib/api-client.ts', () => ({ apiClient: vi.fn() }))
vi.mock('../lib/api.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/api.ts')>()),
  apiBlob: vi.fn(async () => new Blob()),
}))
const request = vi.mocked(apiClient)

afterEach(() => {
  query.clear()
  request.mockReset()
})

it('reloads a recently cached owner avatar list when its management row opens', async () => {
  const hash = 'a'.repeat(64)
  const original = useStore.getState()
  useStore.setState({
    user: { id: 'owner' },
    S: { ...DEF, avatar: { m: { hash, kind: 'image', mime: 'image/png', size: 10, width: 1, height: 1, at: 1 } } },
  })
  request
    .mockResolvedValueOnce({ items: [] })
    .mockResolvedValueOnce({ items: [{ id: 'avatar', media: [hash], status: 'live' }] })
  const host = document.createElement('div')
  const root = mountRoot(host)
  try {
    await listShared({ type: 'avatar', mine: '1' })
    interact(() => root.render(() => <AvatarShareRow lib={{ types: ['avatar'] }} />))
    await vi.waitFor(() => expect(host.querySelector('button')?.textContent?.trim()).toBe('Hide it'))
    expect(request).toHaveBeenCalledTimes(2)
    expect(request.mock.calls[0]?.[0]).toBe(request.mock.calls[1]?.[0])
  } finally {
    root.unmount()
    useStore.setState(original)
  }
})

it('invalidates cached Community lists and item details after a withdrawal', async () => {
  const live = { id: 'item-1', status: 'live' }
  const withdrawn = { ...live, status: 'withdrawn' }
  request
    .mockResolvedValueOnce({ items: [live] })
    .mockResolvedValueOnce({ item: live })
    .mockResolvedValueOnce({ ok: true })
    .mockResolvedValueOnce({ items: [] })
    .mockResolvedValueOnce({ item: withdrawn })
  const browse = { type: 'plan' } as const

  await expect(listShared(browse)).resolves.toEqual({ items: [live] })
  await expect(getShared(live.id)).resolves.toEqual({ item: live })
  await listShared(browse)
  await getShared(live.id)
  expect(request).toHaveBeenCalledTimes(2)

  await withdrawShared(live.id)
  await expect(listShared(browse)).resolves.toEqual({ items: [] })
  await expect(getShared(live.id)).resolves.toEqual({ item: withdrawn })
  expect(request.mock.calls.map(([url, opts]) => [url, opts?.method])).toEqual([
    ['/api/shared?type=plan&sort=new', 'GET'],
    ['/api/shared/item-1', 'GET'],
    ['/api/shared/item-1', 'DELETE'],
    ['/api/shared?type=plan&sort=new', 'GET'],
    ['/api/shared/item-1', 'GET'],
  ])
})
