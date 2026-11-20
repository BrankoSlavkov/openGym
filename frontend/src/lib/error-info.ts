// What a caught value says about a failed request or a refused prompt. Its own module, so tests
// that mock lib/api.ts keep it.

/** What a caught value says about a failure, read field by field: a `catch` can hold anything. */
export interface ErrorInfo {
  name?: string
  message?: string
  status?: number
  code?: string
  retryAfter?: number
  /** The server's answer: its stable `code`, a `retryAfter`, whatever else the route sends. */
  data?: { code?: string; retryAfter?: number; [key: string]: unknown }
}
export function errorInfo(e: unknown): ErrorInfo {
  if (!e || typeof e !== 'object') return {}
  const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const num = (v: unknown) => (typeof v === 'number' ? v : undefined)
  const raw = 'data' in e && e.data && typeof e.data === 'object' ? e.data : null
  const data = raw
    ? {
        ...raw,
        code: 'code' in raw ? str(raw.code) : undefined,
        retryAfter: 'retryAfter' in raw ? num(raw.retryAfter) : undefined,
      }
    : undefined
  return {
    name: 'name' in e ? str(e.name) : undefined,
    message: 'message' in e ? str(e.message) : undefined,
    status: 'status' in e ? num(e.status) : undefined,
    code: 'code' in e ? str(e.code) : undefined,
    retryAfter: 'retryAfter' in e ? num(e.retryAfter) : undefined,
    data,
  }
}
