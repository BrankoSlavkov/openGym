// Whether the Coach is here, once that is known: the Solid side of lib/use-coach-gate.ts. A cold
// start straight on #/coach or #/coach/intake (a reload, a bookmark) reads the store before it has
// the answer: /api/config is fetched at boot without a session, so it carries no `coach` key, and
// setUser asks again only afterwards. Deciding then sent everyone home (QA v1.4.2). Here the
// screens wait for an answer made for this session, asking for one if it is missing, and decide
// after (the rule is lib/coach-gate.ts).
//
// The store's state comes in as accessors (the stores are not Solid yet):
//   const gate = createCoachGate({ config: () => …config, user: () => …user, ready: () => …ready,
//     coachOn: () => isOn(…S, 'coach'), refreshConfig: () => …refreshConfig() })
import { createEffect, createMemo, createSignal } from 'solid-js'
import { coachGate } from '../lib/coach-gate.ts'
import type { CoachGateInput } from '../lib/coach-gate.ts'

type CoachGateSources = {
  config: () => CoachGateInput['config']
  user: () => unknown
  ready: () => boolean
  /** Settings → Modules: the AI Coach switched off is no Coach anywhere, as if it were not set up. */
  coachOn: () => boolean
  /** Asks the server for this session's config (the store's refreshConfig). */
  refreshConfig?: () => unknown
}

/** `known()`: the answer is final for this session; `ok()`: the Coach is available. */
export function createCoachGate(src: CoachGateSources) {
  const [asked, setAsked] = createSignal(false)
  const gate = createMemo(() =>
    coachGate({ config: src.config(), user: src.user(), ready: src.ready(), coachOn: src.coachOn(), asked: asked() }),
  )
  const ask = createMemo(() => gate().ask)
  createEffect(ask, (needed) => {
    if (!needed) return
    let gone = false
    Promise.resolve(src.refreshConfig?.())
      .catch(() => {})
      .finally(() => {
        if (!gone) setAsked(true)
      })
    return () => {
      gone = true
    }
  })
  return { known: createMemo(() => gate().known), ok: createMemo(() => gate().ok) }
}
