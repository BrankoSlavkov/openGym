import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test'
import { getShared, listShared, withdrawShared } from './shared-api.ts'
import { queryClient } from './query-client.ts'

const fetcher = vi.fn(async () => Response.json({ items: [] }))

beforeEach(() => {
  vi.useFakeTimers()
  vi.stubGlobal('fetch', fetcher)
  fetcher.mockClear()
})

afterEach(() => {
  queryClient.clear()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

test('reuses recent browsing results and refetches after they go stale', async () => {
  await listShared({ q: ' squat ' })
  await listShared({ q: 'squat' })
  await getShared('item-1')
  await getShared('item-1')
  expect(fetcher).toHaveBeenCalledTimes(2)

  vi.advanceTimersByTime(15_001)
  await listShared({ q: 'squat' })
  await getShared('item-1')
  expect(fetcher).toHaveBeenCalledTimes(4)
})

test('removes unused browsing queries after a minute', async () => {
  await listShared()
  await getShared('item-1')
  expect(queryClient.getQueryCache().getAll()).toHaveLength(2)
  vi.advanceTimersByTime(60_001)
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0)
})

test('a library write invalidates cached lists and details', async () => {
  await listShared()
  await getShared('item-1')
  await withdrawShared('item-1')
  await listShared()
  await getShared('item-1')
  expect(fetcher).toHaveBeenCalledTimes(5)
})

test('the owner’s management list always fetches fresh', async () => {
  await listShared({ mine: true })
  await listShared({ mine: true })
  expect(fetcher).toHaveBeenCalledTimes(2)
})
