// Live job and proposal state, in Solid (migration-plan.md, D6; was useCoachStatus in
// lib/coach-api.ts), and knowing when to stop.
//
// Jobs are minutes-scale, so the app polls. The one rule worth stating: polling only runs while a
// Coach surface is on screen. `active` lets it run only where there is a Coach to ask (the chat
// passes its gate): asked of a server that has none, it would collect a 503 (401 for a guest).
// It stops when the surface goes. When the account changes, what was read for the last one is
// dropped at once, an answer still on its way is thrown away, and the poll starts over for the new
// one. Errors are swallowed on purpose: a status call failing mid-workout is nothing to interrupt
// anyone about.
import { createEffect, createMemo, createSignal, onCleanup, type Accessor } from 'solid-js'
import { useStore } from '../../store/useStore.ts'
import { sameSession } from '../../data/index.solid.ts'
import { readCoachStatus, type CoachLiveStatus } from './coach-requests.ts'

export const POLL_MS = 3000 // a job is running: often enough to feel live
export const IDLE_MS = 60000 // a Coach screen is open but nothing is running

export type CoachState = CoachLiveStatus & { loading: boolean }
const EMPTY: CoachState = { job: null, pending: null, cap: null, loading: true }

const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)
// A poll's answer, with every part that says the same as before kept as the object it was (and the
// whole, when all do): what reads the waiting proposal is not worked out again on each poll.
function keep(prev: CoachState, next: CoachState): CoachState {
  if (same(prev, next)) return prev
  const kept = { ...next }
  if (same(prev.job, next.job)) kept.job = prev.job
  if (same(prev.pending, next.pending)) kept.pending = prev.pending
  if (same(prev.cap, next.cap)) kept.cap = prev.cap
  if (same(prev.last, next.last)) kept.last = prev.last
  return kept
}

// The server says its Coach is off (503, code off) while this app still holds a config that says it
// is on: an admin switched it off since. Asking the config again turns the Coach screens off
// (lib/coach-gate.ts) and with them this poll, which would otherwise collect the same refusal once
// a minute.
function checkSwitchedOff(e: unknown) {
  if (!e || typeof e !== 'object' || !('status' in e) || e.status !== 503) return
  const data = 'data' in e ? e.data : null
  if (!data || typeof data !== 'object' || !('code' in data) || data.code !== 'off') return
  const { config, refreshConfig } = useStore.getState()
  if (config?.coach?.enabled) Promise.resolve(refreshConfig?.()).catch(() => {})
}

export function createCoachStatus(active: Accessor<boolean>) {
  const account = useStore.select((s) => s.user?.id ?? null)
  const [state, setState] = createSignal<CoachState>(EMPTY)
  let timer: ReturnType<typeof setTimeout> | undefined
  let loop: (() => Promise<void>) | null = null // the running poll loop's `tick`, so a manual refresh can re-pace it
  let seq = 0 // which status request is the newest one
  let gone = false
  let current = sameSession() // whose answer `state` holds

  const refresh = async (): Promise<CoachLiveStatus | null> => {
    if (gone) return null
    const mine = ++seq
    const asker = sameSession()
    // Nobody's any more: the screen is gone, the account changed, or a newer request is on its way.
    const late = () => gone || !asker() || mine !== seq
    try {
      const s = await readCoachStatus()
      // An answer that arrives after a newer request was sent is older than what that request
      // will bring: the idle poll in flight when a run is started must not land after the
      // refresh that follows the start, putting back the run count and last outcome from before.
      if (late()) return s
      current = asker
      setState((prev) => keep(prev, { ...s, loading: false }))
      // A refresh that finds a job in flight, the one the caller just started, must not leave the
      // loop asleep on its idle cadence: without this the card shows up to a minute after the job
      // ended, sitting on "thinking…" the whole time.
      if (s?.job && loop) {
        clearTimeout(timer)
        timer = setTimeout(() => void loop?.(), POLL_MS)
      }
      return s
    } catch (e) {
      if (!late()) setState((s) => keep(s, { ...s, loading: false }))
      if (!gone && asker()) checkSwitchedOff(e)
      return null
    }
  }

  onCleanup(() => {
    gone = true
  })

  // Another account: nothing read for the last one stays (and nothing lands later, see `late`).
  // Before the poll's effect, so what the new loop reads is not dropped.
  createEffect(account, () => {
    setState(EMPTY)
  })

  const running = createMemo(() => (active() ? 'on:' + (account() ?? '') : ''))
  createEffect(running, (on) => {
    if (!on) return
    let stopped = false
    const tick = async () => {
      const s = await refresh()
      if (stopped) return
      clearTimeout(timer)
      timer = setTimeout(() => void tick(), s?.job ? POLL_MS : IDLE_MS)
    }
    loop = tick
    void tick()
    return () => {
      stopped = true
      loop = null
      clearTimeout(timer)
    }
  })

  return {
    /** The whole answer: the same object until something in it changes. */
    state,
    /** False from the moment the account changes, before `state` has been emptied for it. */
    isCurrent: () => current(),
    job: createMemo(() => state().job ?? null),
    pending: createMemo(() => state().pending ?? null),
    cap: createMemo(() => state().cap ?? null),
    last: createMemo(() => state().last ?? null),
    lastError: createMemo(() => state().lastError ?? null),
    maxMessageLen: createMemo(() => state().maxMessageLen),
    refresh,
  }
}

export type CoachStatusView = ReturnType<typeof createCoachStatus>
