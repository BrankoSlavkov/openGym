// A colour tag on one set (beta 11-08: "be able to colour code each exercise set"): the
// lifter's own code, whatever it means to them (a grip, a machine, "felt off", a top set). It
// rides on the set row as `tag`, one of SET_TAGS' ids, an optional field: a set without it is
// what it always was, and an app from before this ignores it. On a per-side set the row, not a
// side. It syncs with the workout, shows in the set row and History, and goes into the CSV
// export (`set_color`). Never colour alone: every tag has a shape and a name too, so it reads
// without colour vision and to a screen reader.

import type { SetRow, SetTag } from './domain-types.ts'

/** One colour tag a set can carry, with its colour and the shape shown beside it. */
export interface SetTagDef {
  id: SetTag
  color: string
  shape: string
}

export const SET_TAGS: readonly SetTagDef[] = [
  { id: 'red', color: '#ff453a', shape: '●' },
  { id: 'orange', color: '#ff9f0a', shape: '▲' },
  { id: 'yellow', color: '#ffd60a', shape: '■' },
  { id: 'green', color: '#30d158', shape: '◆' },
  { id: 'blue', color: '#0a84ff', shape: '★' },
  { id: 'purple', color: '#bf5af2', shape: '♥' },
]
const BY_ID = new Map<string, SetTagDef>(SET_TAGS.map((x) => [x.id, x]))

/** The tag's name in the app's language. */
export function setTagName(id: string | null | undefined): string {
  switch (id) {
    case 'red':
      return 'Red'
    case 'orange':
      return 'Orange'
    case 'yellow':
      return 'Yellow'
    case 'green':
      return 'Green'
    case 'blue':
      return 'Blue'
    case 'purple':
      return 'Purple'
    default:
      return ''
  }
}

/** The set's tag ({ id, color, shape }), or null for a plain set or one it does not know. */
export const setTagOf = (s: SetRow | null | undefined): SetTagDef | null =>
  (s && typeof s.tag === 'string' && BY_ID.get(s.tag)) || null

/** `row` with tag `id`, or without one for null, '' or an id that is not a tag. Never mutates. */
export function withSetTag(row: SetRow | null | undefined, id: string | null | undefined): SetRow {
  const { tag: _old, ...rest }: SetRow = row || {}
  const def = id == null ? undefined : BY_ID.get(id)
  return def ? { ...rest, tag: def.id } : rest
}

/** The CSV cell: the tag's id ("blue"), blank without one. */
export const setTagCell = (s: SetRow | null | undefined): string => setTagOf(s)?.id || ''
