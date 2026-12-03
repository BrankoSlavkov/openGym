// Live-presence heartbeat so the admin dashboard can show who's training now. Signed-in only:
// guests have no server session. Reads fresh state each tick so progress stays current. Shared by
// React's usePresenceHeartbeat and the Solid createPresenceHeartbeat: started once as the workout
// screen opens, its cleanup run as it closes.
import { useStore } from '../../store/useStore.ts'
import { setsDoneActive, setUnitsTotal, supersetUnits } from '../../lib/history.ts'
import { api, beacon } from '../../lib/api.ts'

/** How often a live workout says it is still going. */
export const HEARTBEAT_MS = 20000

/** Starts the heartbeat and returns what stops it, or nothing when nobody is to hear of it. */
export function startPresenceHeartbeat(editing: boolean): (() => void) | undefined {
  // The tour's practice workout is nobody's training: the dashboard never hears of it.
  if (!useStore.getState().user || editing || useStore.getState().tourSandbox) return
  let stopped = false
  const ping = (active: boolean) => {
    const A2 = useStore.getState().S.active
    if (!A2) return
    const u = supersetUnits(A2.entries)
    const c = Math.min(A2.cur ?? NaN, Math.max(0, A2.entries.length - 1))
    const ui = u.findIndex((x) => x.includes(c))
    const tot = setUnitsTotal(A2.entries)
    api('/api/activity', {
      method: 'POST',
      body: JSON.stringify({
        active,
        name: A2.name,
        exIdx: ui + 1,
        exTotal: u.length,
        setsDone: setsDoneActive(A2),
        setsTotal: tot,
        startedAt: A2.start,
      }),
    }).catch(() => {})
  }
  // The cleanup below runs on in-app navigation only. A closed tab, or a home-screen app swiped
  // away or killed by the phone, unmounts nothing, so "training now" kept the athlete until the
  // server's presence expiry, 70 s after they had gone. So the page going away sends the "left"
  // signal itself, and says why: `closed` on pagehide, which the server acts on at once, and
  // `hidden` on visibilitychange, because iOS kills a hidden home-screen app without a pagehide.
  // The server keeps a `hidden` athlete listed for 45 s and a heartbeat cancels it, so a hidden
  // page that keeps running (a phone locked between sets) goes on heartbeating and never blinks
  // off the list; a home-screen app swiped away sends nothing after `hidden` and is gone in 45 s. Each
  // is sent once per hide, re-armed by a heartbeat; the pagehide of a close that went hidden
  // first still sends `closed`, and nothing follows `closed`. A page shown again heartbeats at once.
  let sent: 'hidden' | 'closed' | null = null
  const live = () => {
    sent = null
    ping(true)
  }
  const leave = (reason: 'hidden' | 'closed') => {
    if (sent === 'closed' || sent === reason) return
    sent = reason
    beacon('/api/activity', { active: false, reason })
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') leave('hidden')
    else if (sent && !stopped) live()
  }
  const onHide = () => leave('closed')
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted && sent && !stopped) live()
  }
  live()
  const iv = setInterval(() => {
    if (!stopped) live()
  }, HEARTBEAT_MS)
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onHide)
  window.addEventListener('pageshow', onShow)
  return () => {
    stopped = true
    clearInterval(iv)
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onHide)
    window.removeEventListener('pageshow', onShow)
    // best-effort "left" signal: the beacon survives a tab close, fetch covers in-app nav
    beacon('/api/activity', { active: false, reason: 'navigated' })
    api('/api/activity', { method: 'POST', body: JSON.stringify({ active: false, reason: 'navigated' }) }).catch(
      () => {},
    )
  }
}
