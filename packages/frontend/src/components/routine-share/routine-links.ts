// Routine links that open the app (migration-plan.md, C7a; was in RoutineShare.tsx): a friend's
// routine (#/r/<payload>, https://opengym.ch/r#...) opens a preview with "Add to my routines"
// (RoutinePreviewSheet.solid.tsx, in the lazy sheet chunk), a whole library routine opens through
// LibraryLink.solid.ts. lib/use-routine-links.ts listens for them for the whole app.
import { useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { routinePayloadFromUrl, decodePayload, readRoutineBundle } from '../../lib/routine-link.ts'
import { libraryLinkFromUrl, type LibraryLink } from '../../lib/library-link.ts'
import { openLibraryLink } from '../LibraryLink.solid.ts'
import { routinePreviewSheet } from '../sheets/solid-sheets-lazy.ts'

const toast = (m: string) => useUI.getState().toast(m)

const LINK_ERRORS = {
  'too-new': () => 'This link is from a newer openGym. Update the app to open it.',
  'no-inflate': () => 'This browser can’t open this link. Try it in the openGym app.',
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

/** What an incoming link asks for: a friend's routine ({ payload }), a library one ({ link }), or null. */
export type Incoming = { payload: string } | { link: LibraryLink }
export function incomingLink(url: unknown, indexAddress: string | null = null): Incoming | null {
  const payload = routinePayloadFromUrl(url)
  if (payload) return { payload }
  const link = libraryLinkFromUrl(url, indexAddress)
  return link ? { link } : null
}
export const openIncoming = (item: Incoming) =>
  'payload' in item ? openRoutinePayload(item.payload) : openLibraryLink(item.link)

// A web app opened at <server>/#/r/<payload> (the website's "Open in the web app"): read before
// the router turns the unknown route into /home, and the address put back on the plan.
export const BOOT_LINK: Incoming | null = (() => {
  try {
    const p = routinePayloadFromUrl(globalThis.location?.href || '')
    if (p && globalThis.location.hash.startsWith('#/r/'))
      history.replaceState(history.state, '', location.pathname + location.search + '#/plan')
    return p ? { payload: p } : null
  } catch {
    return null
  }
})()

export function _resetRoutineLinksForTests() {
  lastOpened = { payload: null, at: 0 }
}
