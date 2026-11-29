// The profile as one calculation reads it: a new object only when one of the listed fields changed
// (`update()` keeps every field it did not touch, store/useStore.ts draftOf), so a memo or a chart
// given this view is not worked out again for an edit of anything else. Read only the listed fields
// from it: the others are as old as the last change of a listed one. `daily` also renews it with the
// first edit of a new day, for a calculation that reads today's date.
//
//   const S = createProfileView(() => props.S, ['workouts', 'unit'])
//   const total = createMemo(() => lifetimeVolume(S()))
import { createMemo, type Accessor } from 'solid-js'
import { todayISO } from '../lib/format.ts'

export function createProfileView<T extends object>(
  profile: Accessor<T>,
  fields: readonly (keyof T)[],
  { daily = false }: { daily?: boolean } = {},
): Accessor<T> {
  const view = createMemo(() => ({ S: profile(), day: daily ? todayISO() : '' }), {
    equals: (a, b) => a.day === b.day && fields.every((k) => Object.is(a.S[k], b.S[k])),
  })
  return () => view().S
}
