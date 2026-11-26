// The words of the record marks (lib/set-records.ts), for the React marks (SetRecord.tsx) and the
// Solid badge (RecordBadge.solid.tsx) alike (migration-plan.md, B4). A record is said in words, not
// only with the trophy, so each kind reads as the claim it is.

/** The words for one record kind. On an assistance machine the load is help, so less is more. */
export function recordKindLabel(kind: string, assisted = false) {
  if (kind === 'weight') return assisted ? 'Least help yet' : 'Heaviest yet'
  if (kind === 'reps') return assisted ? 'Most reps with this help' : 'Most reps at this weight'
  if (kind === 'e1rm') return 'Best e1RM'
  if (kind === 'volume') return 'Biggest set'
  return ''
}

/** Every kind a set earned, in words, joined. */
export const recordKindsText = (kinds: readonly string[] | null | undefined, assisted = false) =>
  (kinds || [])
    .map((k) => recordKindLabel(k, assisted))
    .filter(Boolean)
    .join(' · ')
