import type { AppState } from '../lib/domain-types.ts'
import type { ApiOptions } from '../lib/api.ts'

/** These fake servers receive the store's own serialized JSON requests. */
export type JsonApiOptions = Omit<ApiOptions, 'body'> & { body?: string }
export type JsonApiStub = (path: string, options?: JsonApiOptions) => Promise<unknown>
export interface ProfileRequest {
  state?: AppState
  baseRev?: number | null
  [key: string]: unknown
}
export interface RecordedRequest { path: string; method: string; body: ProfileRequest | undefined }

export function profileRequest(options: JsonApiOptions): ProfileRequest | undefined {
  if (!options.body) return undefined
  const body: unknown = JSON.parse(options.body)
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new TypeError('Expected a JSON request object')
  if ('state' in body && (!body.state || typeof body.state !== 'object' || Array.isArray(body.state)))
    throw new TypeError('Expected a profile document')
  if ('baseRev' in body && body.baseRev != null && typeof body.baseRev !== 'number')
    throw new TypeError('Expected a numeric revision')
  return body as ProfileRequest
}

/** A round trip through the same JSON boundary as localStorage and the fake server. */
export function copyJsonFixture<T>(value: T): T {
  return value === undefined ? value : JSON.parse(JSON.stringify(value)) as T
}

export function httpFailure(status: string | number, data?: unknown): Error & { status: string | number; data: unknown } {
  const text = data && typeof data === 'object' && 'error' in data ? data.error : undefined
  return Object.assign(new Error(text ? String(text) : 'HTTP ' + status), { status, data })
}
