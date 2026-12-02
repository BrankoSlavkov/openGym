// What the Coach offered to do in a chat answer (api/coach/core/ask-actions.ts), read from the
// stored chat line and worded for its card, and the pages a web-researched answer used (was in
// CoachActions.tsx). ActionCards.solid.tsx and Sources.solid.tsx draw them; a tap is run-action.ts.
import { EXIDX } from '../../lib/exercises.ts'
import type { AppState } from '../../lib/domain-types.ts'

/** One exercise of a one-off workout the Coach offered. */
export interface CoachActionItem {
  id: string
  sets: number
  sec?: number
  reps?: number
  weight?: number
}
/** What the Coach offered to do (api/coach/core/ask-actions.ts CardAction). */
export type CoachAction =
  | { type: 'workout'; name: string; items: CoachActionItem[] }
  | { type: 'start'; routineId: string }
  | { type: 'note'; text: string }
  | { type: 'exercise'; name: string; bp?: string; mode?: 'time' | 'reps' }
  | { type: 'show'; exId: string; name?: string }
  | { type: 'import'; libraryId: string; title?: string }

type Row = Record<string, unknown>
const isRow = (v: unknown): v is Row => !!v && typeof v === 'object'
const str = (v: unknown): v is string => typeof v === 'string'
const optStr = (v: unknown) => (typeof v === 'string' ? v : undefined)
const optNum = (v: unknown) => (typeof v === 'number' ? v : undefined)
const toItem = (v: unknown): CoachActionItem | null =>
  isRow(v) && str(v.id) && typeof v.sets === 'number'
    ? { id: v.id, sets: v.sets, sec: optNum(v.sec), reps: optNum(v.reps), weight: optNum(v.weight) }
    : null

/** A stored chat line's action (unknown JSON) as a typed one, or null when it is not one we draw. */
export function toCoachAction(a: unknown): CoachAction | null {
  if (!isRow(a)) return null
  switch (a.type) {
    case 'workout':
      return str(a.name) && Array.isArray(a.items)
        ? { type: 'workout', name: a.name, items: a.items.map(toItem).filter((x) => x != null) }
        : null
    case 'start':
      return str(a.routineId) ? { type: 'start', routineId: a.routineId } : null
    case 'note':
      return str(a.text) ? { type: 'note', text: a.text } : null
    case 'exercise':
      return str(a.name) ? { type: 'exercise', name: a.name, bp: optStr(a.bp) } : null
    case 'show':
      return str(a.exId) ? { type: 'show', exId: a.exId, name: optStr(a.name) } : null
    case 'import':
      return str(a.libraryId) ? { type: 'import', libraryId: a.libraryId, title: optStr(a.title) } : null
    default:
      return null
  }
}

export const exName = (id: string) => EXIDX[id]?.n || 'Unknown exercise'
/** An exercise of the one-off workout, as its preview lists it. */
export const itemLine = (it: CoachActionItem) =>
  `${exName(it.id)} · ${it.sec ? `${it.sets} × ${it.sec} s` : `${it.sets} × ${it.reps}`}`

/** The card's title and icon for one action. */
function look(a: CoachAction, S: AppState): { icon: string; title: string; sub?: string } | null {
  switch (a.type) {
    case 'workout':
      return {
        icon: 'play',
        title: `Start “${a.name}” now`,
        sub: a.items.length === 1 ? `${a.items.length} exercise` : `${a.items.length} exercises`,
      }
    case 'start':
      return {
        icon: 'play',
        title: `Start “${(S.routines || []).find((r) => r.id === a.routineId)?.name || 'this routine'}” now`,
      }
    case 'note':
      return { icon: 'note', title: 'Remember this', sub: a.text }
    case 'exercise':
      return { icon: 'plusCircle', title: `Add “${a.name}” to your exercises` }
    case 'show':
      return { icon: 'info', title: exName(a.exId), sub: 'How it’s done' }
    case 'import':
      return {
        icon: 'download',
        title: `Add “${a.title || 'this plan'}” to my plan`,
        sub: 'From the routines library',
      }
    default:
      return null
  }
}

/** The actions of a chat line that are drawn, each with its card's words. */
export const actionCards = (actions: readonly unknown[] | null | undefined, S: AppState) =>
  (actions || []).flatMap((raw) => {
    const a = toCoachAction(raw)
    const l = a && look(a, S)
    return a && l ? [{ a, l }] : []
  })

const hostOf = (u: string) => {
  try {
    return new URL(u).host.replace(/^www\./, '')
  } catch {
    return ''
  }
}
/** The pages to link, http(s) only, each with the words of its link. */
export const sourceLinks = (list: readonly unknown[] | null | undefined) =>
  (list || []).flatMap((s): { url: string; text: string }[] =>
    isRow(s) && str(s.url) && /^https?:\/\//i.test(s.url)
      ? [{ url: s.url, text: optStr(s.title) || hostOf(s.url) }]
      : [],
  )
