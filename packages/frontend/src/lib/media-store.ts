/* The one local store for the photos, GIFs and videos of custom exercises.
 *
 * Every mode shows media from here: a signed-in browser, a guest and the demo. A file gets here either from the editor (picked on this device) or from the
 * server (lib/media-sync.js fetchToStore, checked against its sha256 first); it is then shown from
 * here, offline included.
 *
 * Backends: IndexedDB in a browser (media-store-idb.ts), and memory — for the tests, and for display only when IndexedDB is
 * blocked (a private window in some browsers). The store says which through `persistent`: the
 * editor refuses new files when nothing here would outlive the tab.
 *
 * A record is { hash, mime, size, putAt, shownAt, pending, rejected }:
 *   pending   the server has not confirmed it holds the file (picked here, or imported)
 *   rejected  the server refused it for good (too large, wrong type): it stays here, still
 *             pending, and is not offered again until someone asks (Settings → Photos & videos)
 *   shownAt   when it was last displayed, written at most once an hour — what eviction reads
 *
 * url(hash) hands out an object URL, counted per hash: each
 * caller releases it when done, and an object URL is revoked 30 s after the last release, so a
 * list scrolling back and forth does not decode the same file again and again. Object URLs are
 * only ever made from `new Blob([blob], { type })` with the stored, allowlisted media type: a
 * blob: URL typed text/html would run as this origin if anyone navigated to it.
 */
import { isMediaMime } from './media-refs.ts'

import { idbBackend } from './media-store-idb.ts'

const HOUR = 3600000

/** What the store keeps about one file (the blob is apart, behind getBlob). */
export interface MediaRecord {
  hash: string
  mime: string
  size: number
  putAt: number
  shownAt: number
  pending: boolean
  rejected: boolean
}
export type MediaRecordFields = Partial<Omit<MediaRecord, 'hash'>>

/** Where the records and blobs live: IndexedDB (media-store-idb.ts) or memory. */
export interface MediaBackend {
  name: string
  persistent: boolean
  open(this: void): Promise<boolean>
  all(this: void): Promise<MediaRecord[]>
  getBlob(this: void, hash: string): Promise<Blob | null>
  put(this: void, rec: MediaRecord, blob?: Blob | null): Promise<void>
  patch(this: void, hash: string, fields: MediaRecordFields): Promise<void>
  remove(this: void, hash: string): Promise<void>
  clear(this: void): Promise<void>
}

/** A stored file as get() hands it out. */
export interface StoredMedia {
  blob: Blob
  mime: string
  size: number
  pending: boolean
  rejected: boolean
}

export type CanPlayType = (type: string) => string

export interface MediaStoreOptions {
  fallback?: () => MediaBackend
  now?: () => number
  objectURL?: Pick<typeof URL, 'createObjectURL' | 'revokeObjectURL'>
  revokeDelayMs?: number
  canPlayType?: CanPlayType
}

/** A backend that forgets everything with the page — the tests', and the fallback's. */
export function memoryBackend(): MediaBackend {
  const recs = new Map<string, MediaRecord>()
  const blobs = new Map<string, Blob>()
  return {
    name: 'memory',
    persistent: false,
    async open(this: void) {
      return true
    },
    async all(this: void) {
      return [...recs.values()].map((r) => ({ ...r }))
    },
    async getBlob(this: void, hash) {
      return blobs.get(hash) || null
    },
    async put(this: void, rec, blob) {
      recs.set(rec.hash, { ...rec })
      if (blob) blobs.set(rec.hash, blob)
    },
    async patch(this: void, hash, fields) {
      const r = recs.get(hash)
      if (r) recs.set(hash, { ...r, ...fields })
    },
    async remove(this: void, hash: string): Promise<void> {
      recs.delete(hash)
      blobs.delete(hash)
    },
    async clear(this: void) {
      recs.clear()
      blobs.clear()
    },
  }
}

// The type a <video> can play a file as. A MOV is an MP4 in all that matters to a browser, and
// most refuse "video/quicktime" outright (Chrome, Firefox, Android) while playing the same bytes
// typed video/mp4. Safari plays it as what it is.
export function playType(mime: string, canPlayType: CanPlayType = defaultCanPlay): string {
  if (mime !== 'video/quicktime') return mime
  return canPlayType('video/quicktime') ? mime : 'video/mp4'
}
function defaultCanPlay(type: string): string {
  try {
    return typeof document !== 'undefined' ? document.createElement('video').canPlayType(type) : ''
  } catch {
    return ''
  }
}

interface UrlEntry {
  url: string
  refs: number
  timer: ReturnType<typeof setTimeout> | null
}

export function createMediaStore(
  backend: MediaBackend,
  {
    fallback = memoryBackend,
    now = () => Date.now(),
    objectURL = globalThis.URL,
    revokeDelayMs = 30000,
    canPlayType = defaultCanPlay,
  }: MediaStoreOptions = {},
) {
  let be = backend
  let opening: Promise<void> | null = null
  let persistent = !!backend.persistent
  const index = new Map<string, MediaRecord>()
  const listeners = new Set<() => void>()
  // hash → { url, refs, timer }
  const urls = new Map<string, UrlEntry>()
  const making = new Map<string, Promise<string | null>>() // hash → the url() in progress, so two callers make one
  const held = new Map<string, number>() // hash → how many open editors hold it as their draft (hold)

  const emit = () => {
    for (const fn of listeners) {
      try {
        fn()
      } catch {
        /* a listener's own problem */
      }
    }
  }

  const ready = (): Promise<void> => {
    if (!opening) {
      opening = (async () => {
        let ok = false
        try {
          ok = await be.open()
        } catch {
          ok = false
        }
        if (!ok) {
          be = fallback()
          persistent = false
          await be.open()
        } else persistent = !!be.persistent
        try {
          for (const r of await be.all()) index.set(r.hash, r)
        } catch {
          /* an empty index then */
        }
        emit()
      })()
    }
    return opening
  }

  const revokeNow = (hash: string) => {
    const u = urls.get(hash)
    if (!u) return
    if (u.timer) clearTimeout(u.timer)
    urls.delete(hash)
    try {
      objectURL.revokeObjectURL(u.url)
    } catch {
      /* already gone */
    }
  }

  const store = {
    ready,
    /** Marks files as a draft's (an editor that is open) until the returned function is called.
     *  The local clean-up keeps what is held however long ago it was put: its one-hour grace is
     *  for a draft abandoned, not for one still being written. In memory only — a draft does not
     *  outlive its tab. */
    hold(this: void, hashes: Iterable<string | null | undefined>): () => void {
      const hs = [...new Set(hashes)].filter((h): h is string => !!h)
      for (const h of hs) held.set(h, (held.get(h) || 0) + 1)
      let done = false
      return () => {
        if (done) return
        done = true
        for (const h of hs) {
          const n = (held.get(h) || 0) - 1
          if (n > 0) held.set(h, n)
          else held.delete(h)
        }
      }
    },
    isHeld: (hash: string): boolean => held.has(hash),
    get persistent(): boolean {
      return persistent
    },
    get backendName(): string {
      return be.name
    },
    subscribe(this: void, fn: () => void): () => boolean {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },

    async has(this: void, hash: string): Promise<boolean> {
      await ready()
      return index.has(hash)
    },
    /** The record with its blob, or null. */
    async get(this: void, hash: string): Promise<StoredMedia | null> {
      await ready()
      const r = index.get(hash)
      if (!r) return null
      const blob = await be.getBlob(hash).catch(() => null)
      if (!blob) return null
      return { blob, mime: r.mime, size: r.size, pending: !!r.pending, rejected: !!r.rejected }
    },
    /** Keeps `blob` under `hash`. The same hash is the same bytes, so a second put only updates
     *  the record — `pending` as the caller says: false when the server has just sent it. */
    async put(
      this: void,
      hash: string,
      blob: Blob,
      { mime, pending = true }: { mime?: string; pending?: boolean } = {},
    ): Promise<void> {
      if (!isMediaMime(mime)) throw new Error('media-store: not a media type: ' + mime)
      await ready()
      const t = now()
      const cur = index.get(hash)
      if (cur) {
        const fields: MediaRecordFields = { pending: !!pending, rejected: pending ? !!cur.rejected : false, putAt: t }
        index.set(hash, { ...cur, ...fields })
        await be.patch(hash, fields)
      } else {
        const rec: MediaRecord = { hash, mime, size: blob.size, putAt: t, shownAt: 0, pending: !!pending, rejected: false }
        await be.put(rec, blob)
        index.set(hash, rec)
      }
      emit()
    },
    /** A URL to show the file by, or null when it is not here. Release it when done. */
    async url(this: void, hash: string): Promise<string | null> {
      await ready()
      const have = urls.get(hash)
      if (have) {
        have.refs++
        if (have.timer) clearTimeout(have.timer)
        have.timer = null
        return have.url
      }
      if (making.has(hash)) {
        const u = (await making.get(hash)) ?? null
        if (u) {
          const e = urls.get(hash)
          if (e) {
            e.refs++
            if (e.timer) clearTimeout(e.timer)
            e.timer = null
          }
        }
        return u
      }
      const r = index.get(hash)
      if (!r) return null
      const job = (async (): Promise<string | null> => {
        const blob = await be.getBlob(hash).catch(() => null)
        if (!blob) return null
        const url = objectURL.createObjectURL(new Blob([blob], { type: playType(r.mime, canPlayType) }))
        urls.set(hash, { url, refs: 0, timer: null })
        return url
      })()
      making.set(hash, job)
      let url: string | null
      try {
        url = await job
      } finally {
        making.delete(hash)
      }
      const entry = url && urls.get(hash)
      if (!entry) return null // not here, or removed while the URL was being made
      entry.refs++
      // When it was last shown decides what goes first when the cache is full; an hour is
      // precise enough, and a write per display would be one per scroll.
      if (!t0(r.shownAt) || t0(r.shownAt) + HOUR <= now()) {
        r.shownAt = now()
        be.patch(hash, { shownAt: r.shownAt }).catch(() => {})
      }
      return url
    },
    release(this: void, hash: string): void {
      const u = urls.get(hash)
      if (!u) return
      u.refs = Math.max(0, u.refs - 1)
      if (u.refs || u.timer) return
      u.timer = setTimeout(() => {
        const cur = urls.get(hash)
        if (cur && !cur.refs) revokeNow(hash)
      }, revokeDelayMs)
    },
    async markSynced(this: void, hash: string): Promise<void> {
      await ready()
      const r = index.get(hash)
      if (!r || (!r.pending && !r.rejected)) return
      Object.assign(r, { pending: false, rejected: false })
      await be.patch(hash, { pending: false, rejected: false })
      emit()
    },
    async markRejected(this: void, hash: string): Promise<void> {
      await ready()
      const r = index.get(hash)
      if (!r || r.rejected) return
      r.rejected = true
      await be.patch(hash, { rejected: true })
      emit()
    },
    async remove(this: void, hash: string): Promise<void> {
      await ready()
      if (!index.has(hash)) return
      revokeNow(hash)
      index.delete(hash)
      await be.remove(hash).catch(() => {})
      emit()
    },
    /** Deletes every record not in `keep`, except those put at or after `keepPutAfter` — a file
     *  picked meanwhile in an editor that is still open, or by another tab. */
    async retainOnly(
      this: void,
      keep: ReadonlySet<string>,
      { keepPutAfter = now() }: { keepPutAfter?: number } = {},
    ): Promise<number> {
      await ready()
      let removed = 0
      // oxlint-disable-next-line unicorn/no-useless-spread -- Snapshot iteration while callbacks or awaited writes may mutate the collection.
      for (const [hash, r] of [...index]) {
        if (keep.has(hash) || (r.putAt || 0) >= keepPutAfter) continue
        revokeNow(hash)
        index.delete(hash)
        await be.remove(hash).catch(() => {})
        removed++
      }
      if (removed) emit()
      return removed
    },
    async clearAll(this: void): Promise<void> {
      await ready()
      // oxlint-disable-next-line unicorn/no-useless-spread -- Snapshot iteration while callbacks or awaited writes may mutate the collection.
      for (const hash of [...urls.keys()]) revokeNow(hash)
      index.clear()
      await be.clear().catch(() => {})
      emit()
    },
    async list(this: void): Promise<MediaRecord[]> {
      await ready()
      return [...index.values()].map((r) => ({ ...r }))
    },
    async usage(this: void): Promise<{ bytes: number; count: number }> {
      await ready()
      let bytes = 0
      for (const r of index.values()) bytes += r.size || 0
      return { bytes, count: index.size }
    },
    async pendingHashes(this: void): Promise<Set<string>> {
      await ready()
      return store.pendingNow()
    },
    /** The pending hashes as the index holds them right now — empty before it has loaded. For
     *  the sign-out check (lib/media-owed.js), which cannot wait. */
    pendingNow(this: void): Set<string> {
      return new Set([...index.values()].filter((r) => r.pending).map((r) => r.hash))
    },
    /** The rejected hashes, for Settings to say what the server would not take. */
    rejectedNow(this: void): Set<string> {
      return new Set([...index.values()].filter((r) => r.rejected).map((r) => r.hash))
    },
  }
  return store
}
const t0 = (v: unknown): number => (typeof v === 'number' ? v : 0)

export type MediaStore = ReturnType<typeof createMediaStore>

let shared: MediaStore | null = null
/** The app's store, in IndexedDB. Made on
 *  first use, so importing this module opens nothing. */
export function getMediaStore(): MediaStore {
  if (!shared) shared = createMediaStore(idbBackend())
  return shared
}
/** Whether anything in this session has used the store (the sync at start, the editor, a
 *  thumbnail) and so made and opened it. */
export const mediaStoreInUse = () => shared !== null
/** Tests only: swap the shared store (null makes a fresh one on next use). */
export function _setMediaStore(s: MediaStore | null): void {
  shared = s
}

/** The shared store under the name the rest of the app uses. A thin forwarder, so that importing
 *  it is free and a test can swap what it forwards to (_setMediaStore). */
export const mediaStore: MediaStore = new Proxy({} as MediaStore, {
  get(this: void, _, key) {
    const s = getMediaStore()
    const v: unknown = Reflect.get(s, key)
    return typeof v === 'function' ? v.bind(s) : v
  },
})
