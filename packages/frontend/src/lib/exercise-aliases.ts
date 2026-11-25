const MAX_ALIASES = 20
const MAX_LENGTH = 80
type AliasMap = Record<string, unknown>
let overrides: AliasMap = {}

/** Whatever names an exercise was given (a list or a comma/line separated text), cleaned and capped. */
export function normalizeAliases(value: unknown): string[] {
  const values: unknown[] = typeof value === 'string' ? value.split(/[,\n]/) : Array.isArray(value) ? value : []
  const seen = new Set()
  return values
    .filter((v): v is string => typeof v === 'string')
    .map((v) =>
      v
        // oxlint-disable-next-line no-control-regex -- Control characters must be matched explicitly when sanitizing imported text.
        .replace(/[\u0000-\u001f\u007f]/g, ' ')
        .trim()
        .slice(0, MAX_LENGTH),
    )
    .filter((v) => {
      const key = v.toLocaleLowerCase()
      if (!v || seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, MAX_ALIASES)
}

let shown: AliasMap = {}
const asMap = (m: unknown): AliasMap => (m && typeof m === 'object' && !Array.isArray(m) ? (m as AliasMap) : {})
/** What these helpers read of an exercise. */
type AliasedExercise = { id?: string; aliases?: unknown } | null | undefined

// Register every adopted/restored state, including an empty map when switching profiles. The
// second map is S.exShownName (#903): the other name an exercise is shown by.
export const registerExerciseAliases = (map: unknown, shownMap: unknown): void => {
  overrides = asMap(map)
  shown = asMap(shownMap)
}
export const aliasSnapshot = (): AliasMap => overrides
export const exerciseAliases = (ex: AliasedExercise, map: AliasMap | null | undefined = overrides): string[] =>
  normalizeAliases(map && ex?.id != null && Object.hasOwn(map, ex.id) ? map[ex.id] : ex?.aliases)

/**
 * The other name this exercise is shown by everywhere (#903), as it was typed, or null for its own
 * name. S.exShownName[exId] holds the pick; it only counts while that name is still one of the
 * exercise's other names, so taking the name off the list brings the catalogue title back.
 */
export function shownNameOf(ex: AliasedExercise, map: unknown = shown, aliasMap: AliasMap = overrides): string | null {
  const pick = ex && ex.id != null ? asMap(map)[ex.id] : undefined

  if (typeof pick !== 'string' || !pick.trim()) return null
  const key = pick.trim().toLocaleLowerCase()
  return exerciseAliases(ex, aliasMap).find((a) => a.toLocaleLowerCase() === key) || null
}
