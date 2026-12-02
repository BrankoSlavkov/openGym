// The network and the passkey prompts stood in for, for Settings → Account's Solid tests
// (account.test-util.tsx, migration-plan.md, D1). Every request of the data layer goes through
// lib/api.ts's `api`. Kept apart from the store so a test's mock of lib/api.ts can load it:
//
//   vi.mock('../../lib/api.ts', async (orig) => (await import('../account/account-net.test-util.ts')).apiMock(await orig()))
//
// Only made-up credentials; nothing here reaches a server.
import { vi } from 'vite-plus/test'

export interface ApiCall {
  path: string
  method: string
  body: Record<string, unknown> | null
}
/** A value, an Error to throw, or a function of the call that returns either. */
type Answer = unknown
export interface Proof {
  cid: string
  credential: { id: string }
}

/** The network and the prompts, as the test sets them. */
export const net = {
  webauthn: true,
  calls: [] as ApiCall[],
  answers: {} as Record<string, Answer>,
  toast: vi.fn<(msg: string) => void>(),
  passkeyAssertion: vi.fn<(opts?: { signal?: AbortSignal }) => Promise<Proof>>(),
  createPasskey: vi.fn<(options: unknown) => Promise<unknown>>(),
  passkeyLogin: vi.fn<() => Promise<unknown>>(),
  passkeyRegister: vi.fn<(name: string, code?: string) => Promise<unknown>>(),
}

async function api(path: string, init?: RequestInit) {
  const method = (init?.method || 'GET').toUpperCase()
  const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : null
  const call = { path, method, body }
  net.calls.push(call)
  const a = net.answers[method + ' ' + path]
  const v = typeof a === 'function' ? await a({ ...call, signal: init?.signal }) : a
  if (v instanceof Error) throw v
  return v ?? {}
}

/** lib/api.ts with the network and the prompts stood in for; the rest (passkeyError, …) real. */
export const apiMock = (real: object) => ({
  ...real,
  api,
  webauthnOK: () => net.webauthn,
  passkeyAssertion: (opts?: { signal?: AbortSignal }) => net.passkeyAssertion(opts),
  createPasskey: (options: unknown) => net.createPasskey(options),
  passkeyLogin: () => net.passkeyLogin(),
  passkeyRegister: (name: string, code?: string) => net.passkeyRegister(name, code),
})

/** A refusal as lib/api.ts throws it. */
export const fail = (status: number, data: { error?: string; code?: string; retryAfter?: number } = {}) =>
  Object.assign(new Error(data.error || 'HTTP ' + status), { status, data })
/** A prompt's or the browser's own error, by name (NotAllowedError, InvalidStateError…). */
export const named = (name: string) => Object.assign(new Error(name), { name })
