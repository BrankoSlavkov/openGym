import type { ActiveEntry, ActiveSession, AppState } from '../../lib/domain-types.ts'

const syncFields = new Set(['active', '_ts', 'edited', 'deleted'])
const sameJson = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b)

function entryHeader(entry: ActiveEntry | null | undefined) {
  if (!entry) return entry
  const { sets: _sets, topW: _topW, ...header } = entry
  return header
}

const sessionHeaders = new WeakMap<ActiveSession, string>()

function sessionHeader(session: ActiveSession) {
  const cached = sessionHeaders.get(session)
  if (cached !== undefined) return cached
  const { entries, ...details } = session
  const header = JSON.stringify([details, entries.map(entryHeader)])
  sessionHeaders.set(session, header)
  return header
}

/**
 * The block renders its own rows. Other entries still matter for duplicate names, ordering and
 * superset rest, which read their headers. A workout draft clones the entries even when only one
 * row changed, so compare those small JSON values after checking their identity.
 */
export function sameBlockState(a: AppState, b: AppState, index: number): boolean {
  if (a === b) return true
  const before = a as Record<string, unknown>
  const after = b as Record<string, unknown>
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (!syncFields.has(key) && before[key] !== after[key]) return false
  }
  if (a.active === b.active) return true
  if (!a.active || !b.active) return false
  return (
    sameJson(a.active.entries[index], b.active.entries[index]) && sessionHeader(a.active) === sessionHeader(b.active)
  )
}
