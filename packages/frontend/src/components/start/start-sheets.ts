// How Start begins a planned session (migration-plan.md, B8; was StartSheets.tsx). A plain module the
// shell's tab bar calls: a start with nothing to ask goes straight into the start flow; the leftovers
// question, the preview and the start picker are Solid sheets in the lazy chunk, loaded on first use.
import { useStore } from '../../store/useStore.ts'
import { todayISO } from '../../lib/format.ts'
import { leftoversBefore } from '../../lib/leftovers.ts'
import { askLeftovers, previewSheet, startPickerSheet } from '../sheets/solid-sheets-lazy.ts'
import { startFlow } from './start-flow.ts'

export { previewSheet, startPickerSheet }

// Settings → Workout → "Preview before starting" (#976): a planned session opens on what it
// holds, with Start at its foot, instead of starting on the tap. Off (the default) starts at once,
// the way it always did. Every start of a planned session goes through here.
export function startOrPreview(routineIds?: string | readonly string[] | null) {
  const ids = typeof routineIds === 'string' ? (routineIds ? [routineIds] : []) : [...(routineIds || [])]
  const S = useStore.getState().S
  // #985: the last session ended before its routine did. Asked once per such session, then the
  // answer is remembered (S.leftoverSeen) and Start goes back to one tap.
  const left = ids.length ? leftoversBefore(S, todayISO(), ids) : null
  if (left) return askLeftovers(left, ids)
  if (S.previewStart === true && ids.length) {
    previewSheet(ids)
    return
  }
  startFlow(ids)
}
