// A small cache of server reads, keyed like the generated client's query keys (['/api/shared', params]).
// What the app used from React Query's QueryClient, without React: callers asking for the same key at
// once share one request, an answer is reused for `staleTime`, dropped `gcTime` after its last fetch,
// and clear() aborts every read in flight so it cannot satisfy the next account (query-session.ts).
// Mutations are never replayed: nothing here retries.

export type QueryKey = readonly unknown[]

export interface FetchQueryOptions<T> {
  queryKey: QueryKey
  queryFn: (context: { signal: AbortSignal }) => Promise<T>
  /** How long an answer is reused, in ms (0: every call asks, though one in flight is shared). */
  staleTime?: number
  /** How long an answer is kept after its fetch, in ms. */
  gcTime?: number
}

interface Entry {
  queryKey: QueryKey
  has: boolean
  data: unknown
  updatedAt: number
  pending: Promise<unknown> | null
  controller: AbortController | null
  gc: ReturnType<typeof setTimeout> | null
}

/** A key as one string: object keys sorted, so { a, b } and { b, a } are one query. */
function hashKey(key: QueryKey): string {
  return JSON.stringify(key, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  )
}

export function createQueryClient() {
  const entries = new Map<string, Entry>()

  const entryFor = (queryKey: QueryKey): Entry => {
    const hash = hashKey(queryKey)
    let entry = entries.get(hash)
    if (!entry) {
      entry = { queryKey, has: false, data: undefined, updatedAt: 0, pending: null, controller: null, gc: null }
      entries.set(hash, entry)
    }
    return entry
  }
  const scheduleGc = (hash: string, entry: Entry, gcTime: number) => {
    if (entry.gc) clearTimeout(entry.gc)
    entry.gc = setTimeout(() => {
      if (entries.get(hash) === entry && !entry.pending) entries.delete(hash)
    }, gcTime)
  }

  return {
    fetchQuery<T>({ queryKey, queryFn, staleTime = 0, gcTime = 0 }: FetchQueryOptions<T>): Promise<T> {
      const hash = hashKey(queryKey)
      const entry = entryFor(queryKey)
      if (entry.has && Date.now() - entry.updatedAt < staleTime) return Promise.resolve(entry.data as T)
      if (entry.pending) return entry.pending as Promise<T>
      const controller = new AbortController()
      const pending = new Promise<T>((resolve, reject) => {
        controller.signal.addEventListener('abort', () => reject(new Error('The query was cancelled')))
        queryFn({ signal: controller.signal }).then(resolve, reject)
      }).then(
        (data) => {
          if (entries.get(hash) === entry) {
            Object.assign(entry, { has: true, data, updatedAt: Date.now(), pending: null, controller: null })
            scheduleGc(hash, entry, gcTime)
          }
          return data
        },
        (err: unknown) => {
          if (entries.get(hash) === entry) {
            Object.assign(entry, { pending: null, controller: null })
            scheduleGc(hash, entry, gcTime)
          }
          throw err
        },
      )
      entry.pending = pending
      entry.controller = controller
      return pending
    },
    getQueryData<T>(queryKey: QueryKey): T | undefined {
      const entry = entries.get(hashKey(queryKey))
      return entry?.has ? (entry.data as T) : undefined
    },
    setQueryData<T>(queryKey: QueryKey, data: T): void {
      Object.assign(entryFor(queryKey), { has: true, data, updatedAt: Date.now() })
    },
    /** Marks the matching answers stale: the next fetch asks the server. */
    invalidateQueries({ predicate }: { predicate: (query: { queryKey: QueryKey }) => boolean }): Promise<void> {
      for (const entry of entries.values()) if (predicate(entry)) entry.updatedAt = -Infinity
      return Promise.resolve()
    },
    /** Drops every answer and aborts every read in flight. */
    clear(): void {
      const all = [...entries.values()]
      entries.clear()
      for (const entry of all) {
        if (entry.gc) clearTimeout(entry.gc)
        entry.controller?.abort()
      }
    },
    /** How many queries are held (tests). */
    size: () => entries.size,
  }
}

export type QueryClient = ReturnType<typeof createQueryClient>

export const queryClient = createQueryClient()
