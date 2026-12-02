// Opening a routine link (migration-plan.md, C7a; was in RoutineShare.tsx): a friend's routine
// (#/r/<payload>, https://opengym.ch/r#...) opens a preview with "Add to my routines"
// (RoutinePreviewSheet.solid.tsx, in the lazy sheet chunk). Reading the links and the address is
// lib/routine-links.ts; the shell listens through primitives/create-routine-links.ts (A6).
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { decodePayload, readRoutineBundle } from '../../lib/routine-link.ts'
export { incomingLink, type Incoming } from '../../lib/routine-links.ts'
import { routinePreviewSheet } from '../sheets/solid-sheets-lazy.ts'

const toast = (m: string) => useUI.getState().toast(m)

const LINK_ERRORS = {
  'too-new': () => 'This link is from a newer version of RepLedger. Update the app to open it.',
  'no-inflate': () => 'This browser can’t open this link. Try it in the RepLedger app.',
  empty: () => 'Nothing in this routine works here, sorry.',
}

let lastOpened: { payload: string | null; at: number } = { payload: null, at: 0 }

/** Opens the preview for a link's payload (or says why not). Resolves true when it opened. */
export async function openRoutinePayload(payload: string | null | undefined, now = Date.now()) {
  if (!payload) return false
  // Ignore closely repeated openings of the same link.
  if (lastOpened.payload === payload && now - lastOpened.at < 5000) return false
  lastOpened = { payload, at: now }
  try {
    const data = await decodePayload(payload)
    const parsed = readRoutineBundle(data, useStore.getState().S.unit || 'kg')
    routinePreviewSheet(parsed)
    return true
  } catch (e) {
    const code = e && typeof e === 'object' && 'code' in e ? e.code : null
    toast(
      code === 'too-new' || code === 'no-inflate' || code === 'empty'
        ? LINK_ERRORS[code]()
        : 'This routine link is broken or cut off.',
    )
    return false
  }
}

export function _resetRoutineLinksForTests() {
  lastOpened = { payload: null, at: 0 }
}
