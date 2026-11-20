// The toast for a request the server refused (the Coach's plan and refine requests).

/**
 * The line for the error's failure class (its `data.code`, looked up in `lines`, own keys only),
 * else the error's own message, else `fallback`.
 */
export function requestErrorText(e: unknown, lines: Readonly<Record<string, string>>, fallback: string): string {
  const data = e && typeof e === 'object' && 'data' in e ? e.data : null
  const code = data && typeof data === 'object' && 'code' in data ? data.code : null
  const byClass = typeof code === 'string' && Object.prototype.hasOwnProperty.call(lines, code) ? lines[code] : ''
  const message = e && typeof e === 'object' && 'message' in e && typeof e.message === 'string' ? e.message : ''
  return byClass || message || fallback
}
