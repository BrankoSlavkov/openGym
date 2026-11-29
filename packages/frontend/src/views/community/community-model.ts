import { ListSharedType, type SharedItem } from '../../generated/models/index.ts'
import { TYPE } from '../../lib/shared-items.ts'
import { exOr } from '../../lib/exercises.ts'

export type SharedFile = { hash: string; size?: number; kind?: string; poster?: SharedFile | null }
type Glyph = { v: string; c?: string }
type SharedPayload = {
  m?: SharedFile
  media?: SharedFile | SharedFile[]
  flame?: Glyph | null
  freeze?: Glyph | null
  accent?: string
  exId?: string
  exName?: string
  text?: string
  ex?: { bp?: string; eq?: string; desc?: string }
  bundle?: { routines?: SharedRoutine[] }
  fields?: { name?: string; unit?: string }[]
  profile?: { equipment?: string[] }
}
type SharedRoutine = { name?: string; ex?: unknown; n?: number }

// The generated client types payloads and summaries as loose records.
export const payloadOf = (item: SharedItem) => (item.payload ?? {}) as SharedPayload
export const summaryRoutines = (item: SharedItem) => {
  const rs = item.summary?.routines
  return Array.isArray(rs) ? (rs as SharedRoutine[]) : null
}
export const oneFile = (m: SharedPayload['media']) => (m && !Array.isArray(m) ? m : null)
export const files = (m: SharedPayload['media']) => (Array.isArray(m) ? m : [])

export const metaOf = (type?: string | null) => (type ? TYPE[type] : undefined)
export const isListType = (t?: string): t is ListSharedType => !!t && Object.hasOwn(ListSharedType, t)
export const knownExercise = (id?: string) => {
  const ex = id ? exOr(id) : null
  return ex && !('missing' in ex && ex.missing) ? ex : null
}
export const serverName = () => {
  const base = typeof location !== 'undefined' ? location.origin : ''
  try {
    return new URL(base).host
  } catch {
    return base || 'this server'
  }
}

const STATUS: Record<string, string> = {
  pending: 'Waiting for a look',
  hidden: 'Hidden by an admin',
  withdrawn: 'Not shared any more',
  removed: 'Removed by an admin',
}
export const statusWords = (status?: string) => (status ? STATUS[status] : undefined)
export const isStillShared = (item: SharedItem) => item.status !== 'withdrawn' && item.status !== 'removed'
