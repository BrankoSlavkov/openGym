// Whether the Coach is here, once that is known, without a framework: the rule behind
// lib/use-coach-gate.ts (React) and primitives/create-coach-gate.ts (Solid). A cold start straight
// on #/coach or #/coach/intake reads the store before /api/config has answered for this session,
// so the screens wait for an answer made for this session, asking for one if it is missing.
import { coachAvailable } from './coach.ts'
import { DEMO } from './demo.ts'

export type CoachGateInput = {
  config: { coach?: { enabled?: boolean } | null } | null | undefined
  user: unknown
  ready: boolean
  /** Settings → Modules: the AI Coach switched off is no Coach anywhere, as if it were not set up. */
  coachOn: boolean
  /** A fresh /api/config was asked for this session and has answered (or failed). */
  asked: boolean
}

/** `ok` the Coach is available; `known` the answer is final for this session; `ask` a fresh
 *  config is needed before it can be. */
export function coachGate({ config, user, ready, coachOn, asked }: CoachGateInput) {
  const ok = coachOn && coachAvailable(config, user, { demo: DEMO })
  // /api/config fetched at boot without a session carries no `coach` key: not an answer yet.
  const fresh = !user || !!(config && 'coach' in config)
  return { ok, known: ok || (ready && (fresh || asked)), ask: ready && !ok && !fresh && !asked }
}
