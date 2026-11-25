// Keeps the running workout (`S.active`) the same on every device of a signed-in profile (fork
// feature): start on the phone, carry on from the laptop. The profile sync leaves `active` out on
// purpose (useStore.ts restoredStateFor), so this rides on its own route, /api/live
// (api/live-session.js), with its own newest-stamp-wins rule (lib/live-session.js).
//
// A change here goes up shortly after it is made; the server's copy is read every few seconds
// while the app is visible, and on every return to it.
import type { StoreApi } from './create-store.ts'
import { api } from '../lib/api.ts'
import { inUnitOf } from '../lib/sync-merge.ts'
import { decide, stampAfter, sameSession } from '../lib/live-session.ts'
import type { LiveCopy } from '../lib/live-session.ts'
import type { StoreState } from './useStore.ts'

const POLL_MS = 8000
const PUSH_MS = 700
const metaKey = (uid: string) => 'gym_live_v1:' + uid
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object'
const errStatus = (e: unknown) => (isObj(e) ? e.status : undefined)

/** The store this rides on: what it reads of it and how it is told of changes. */
export type LiveStore = Pick<StoreApi<StoreState>, 'getState' | 'subscribe'>

export function startLiveSync(store: LiveStore): void {
  let uid: string | null = null // the profile being synced; null while signed out
  let meta = { at: 0, dirty: false }
  let seen: string | null = null // JSON of the `active` last looked at, to tell a change here from none
  let pushTm: ReturnType<typeof setTimeout> | undefined,
    pollTm: ReturnType<typeof setTimeout> | undefined
  let busy: Promise<void> | null = null // the request in flight, so a pull and a push never cross
  let again = false // a push asked for while busy
  let off = false // a server without /api/live (404): nothing to sync with

  const loadMeta = (id: string) => {
    try {
      const m: unknown = JSON.parse(localStorage.getItem(metaKey(id)) ?? 'null')
      if (isObj(m)) return { at: Number(m.at) || 0, dirty: !!m.dirty }
    } catch {
      /* none */
    }
    return null
  }
  const saveMeta = () => {
    try {
      if (uid) localStorage.setItem(metaKey(uid), JSON.stringify(meta))
    } catch {
      /* storage full or blocked */
    }
  }
  const json = (a: unknown) => JSON.stringify(a ?? null)
  const live = () => {
    const st = store.getState()
    if (!uid || off || !st.ready || st.tourSandbox || st.user?.id !== uid) return null
    return st
  }

  // The server's copy, in this profile's unit, as this device's running workout.
  const adopt = (srv: LiveCopy) => {
    const st = live()
    if (!st) return
    const conv = srv.active
      ? (inUnitOf({ unit: srv.unit || 'kg', active: srv.active }, st.S)?.active ?? srv.active)
      : null
    meta = { at: Number(srv.at) || 0, dirty: false }
    saveMeta()
    if (sameSession(conv, st.S.active)) {
      seen = json(st.S.active)
      return
    }
    seen = json(conv) // before the update, so the subscriber does not send it straight back
    st.update((S) => {
      S.active = conv ? JSON.parse(JSON.stringify(conv)) : null
    }, false)
    seen = json(store.getState().S.active)
  }

  const run = (fn: () => Promise<void>) => {
    if (busy) {
      again = true
      return busy
    }
    busy = (async () => {
      try {
        await fn()
      } finally {
        busy = null
      }
    })()
    return busy
  }

  const push = (): Promise<void> =>
    run(async () => {
      const st = live()
      if (!st || !meta.dirty) return
      const at = meta.at
      try {
        await api('/api/live', {
          method: 'PUT',
          body: JSON.stringify({ active: st.S.active ?? null, unit: st.S.unit === 'lb' ? 'lb' : 'kg', at }),
        })
        if (meta.at === at) {
          meta.dirty = false
          saveMeta()
        }
      } catch (e) {
        const data = isObj(e) && isObj(e.data) ? (e.data as LiveCopy) : null
        if (errStatus(e) === 409 && data) adopt(data)
        else if (errStatus(e) === 404) off = true
        // offline or refused: still dirty, the next pull sends it
      }
    }).then(() => {
      if (again) {
        again = false
        return push()
      }
    })

  const pull = (): Promise<void> =>
    run(async () => {
      const st = live()
      if (!st || document.visibilityState === 'hidden') return
      let srv: LiveCopy
      try {
        srv = await api<LiveCopy>('/api/live')
      } catch (e) {
        if (errStatus(e) === 404) off = true
        return
      }
      if (!live()) return
      const what = decide({ active: store.getState().S.active, at: meta.at, dirty: meta.dirty }, srv)
      if (what === 'adopt') adopt(srv)
      else if (what === 'push') {
        meta = { at: stampAfter(Date.now(), Math.max(meta.at, Number(srv.at) || 0)), dirty: true }
        saveMeta()
        again = true // runs right after this pull
      } else if ((Number(srv.at) || 0) > meta.at) {
        meta.at = Number(srv.at)
        saveMeta()
      }
    }).then(() => {
      if (again) {
        again = false
        return push()
      }
    })

  const schedulePoll = () => {
    clearTimeout(pollTm)
    pollTm = setTimeout(() => {
      void pull()
      schedulePoll()
    }, POLL_MS)
  }

  const begin = (id: string | null) => {
    uid = id
    off = false
    clearTimeout(pushTm)
    if (!id) {
      clearTimeout(pollTm)
      return
    }
    const a = store.getState().S.active
    // First run on this device: a workout already running here has never been sent.
    meta = loadMeta(id) || { at: 0, dirty: !!a }
    seen = json(a)
    wasLive = !!live()
    saveMeta()
    void pull()
    schedulePoll()
  }

  let wasLive = false
  store.subscribe((st) => {
    const id = st.user?.id || null
    if (id !== uid) begin(id)
    const now = !!live()
    // Boot finished (or a tour ended): look at the server's copy before anything goes up.
    if (now && !wasLive) {
      wasLive = true
      seen = json(st.S.active)
      void pull()
      return
    }
    wasLive = now
    if (!now) return
    const j = json(st.S.active)
    if (j === seen) return
    seen = j
    meta = { at: stampAfter(Date.now(), meta.at), dirty: true }
    saveMeta()
    clearTimeout(pushTm)
    pushTm = setTimeout(push, PUSH_MS)
  })

  const wake = () => {
    if (document.visibilityState === 'visible') void pull()
  }
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      clearTimeout(pushTm)
      void push()
    } // the last set before the phone goes in the pocket
    else void pull()
  })

  window.addEventListener('focus', wake)
  window.addEventListener('online', wake)

  begin(store.getState().user?.id || null)
}
