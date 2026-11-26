// A memo that recomputes only when one of its listed inputs changes (React's useMemo deps), for
// derived values over the whole profile: `compute` reads `props.S` untracked, so an unrelated edit
// (a setting, a weigh-in) does not walk the workout history again.
//
//   const streak = createDepsMemo(() => [props.S.workouts, props.S.weekStart], () => streakInfo(props.S, today))
import { createMemo, untrack, type Accessor } from 'solid-js'

/** Two lists with the same items in the same order (Object.is). */
export const sameItems = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((x, i) => Object.is(x, b[i]))

export function createDepsMemo<T>(deps: () => readonly unknown[], compute: () => T): Accessor<T> {
  const key = createMemo(deps, { equals: sameItems })
  return createMemo(() => {
    key()
    return untrack(compute)
  })
}
