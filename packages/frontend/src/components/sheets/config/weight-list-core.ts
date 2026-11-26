// The weight lists' shared steps (migration-plan.md, B3): one typed weight, several pasted at once
// (#926), and a machine's stack (#688). Used by the React editors that ExConfigSheet and the
// exercise detail sheet still draw and by the Solid ones (StackEditor, WeightListPaste, the
// dumbbell list). The lists themselves are lib/dumbbells.ts.
import { cleanWeights, parseWeightList, stackFromStep, withStack } from '../../../lib/dumbbells.ts'
import type { WeightUnit } from '../../../lib/domain-types.ts'
import { toast, update } from '../shared/store.ts'

/** Whether numbers here are written with a decimal comma (the list may say 11,3). */
export const decimalComma = () => {
  try {
    return new Intl.NumberFormat('en-GB').format(1.5).includes(',')
  } catch {
    return false
  }
}

/** The one weight in the field, or null (and a toast) when it is not a weight. */
export function typedWeight(draft: number | null): number | null {
  const w = cleanWeights([draft])[0]
  if (!w) {
    toast('Enter a valid weight')
    return null
  }
  return w
}

/** The pasted list's weights, or null (and a toast) when there are none. */
export function pastedWeights(text: string): number[] | null {
  const ws = parseWeightList(text, decimalComma())
  if (!ws.length) {
    toast('Enter a valid weight')
    return null
  }
  return ws
}

/** A machine's stack for this exercise, in its unit (lib/dumbbells.ts withStack, stamped). */
export const saveStack = (exId: string, unit: WeightUnit, ws: number[]) =>
  update((s) => {
    s.stackWeights = withStack({ unit, stackWeights: s.stackWeights }, exId, ws)
  })

/**
 * The quick fill: an even run from three numbers. With a list already there it is added on top
 * (#926: a second, finer run), and the fields are emptied for the next one ('more'); a first fill
 * keeps them ('fresh'). Null (and a toast) when the numbers make no run.
 */
export function fillStack(
  first: number | null,
  step: number | null,
  count: number | null,
  list: number[],
  save: (ws: number[]) => void,
): 'fresh' | 'more' | null {
  const ws = stackFromStep(first, step, count || 10)
  if (!ws.length) {
    toast('Enter a valid weight')
    return null
  }
  save(list.length ? [...list, ...ws] : ws)
  return list.length ? 'more' : 'fresh'
}
