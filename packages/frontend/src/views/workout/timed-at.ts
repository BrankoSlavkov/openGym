import { useStore } from '../../store/useStore.ts'
import { modeOf } from '../../lib/history.ts'

// What the chain needs from this screen (store/useUI.js bindAuto): the next hold that starts by
// itself, the move to its exercise, its start, and the holds after it for the locked phone.
export const timedAt = (idx: number) => {
  const live = useStore.getState().S.active
  const en = live?.entries?.[idx]
  return !!en && modeOf({ ...(en.target || {}), id: en.id }) === 'time'
}
