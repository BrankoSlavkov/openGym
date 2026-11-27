// Links that open the app on a routine (components/RoutineShare.tsx shares them): a friend's routine
// (https://opengym.ch/r#<payload>, or the web app at <server>/#/r/<payload>) or a whole library
// routine (https://opengym.ch/routines/<slug>/, lib/library-link.ts). The listening is
// primitives/create-routine-links.ts; this module reads the links and the address.
import { routinePayloadFromUrl } from './routine-link.ts'
import { libraryLinkFromUrl, type LibraryLink } from './library-link.ts'

/** What an incoming link asks for: a friend's routine ({ payload }), a library one ({ link }), or null. */
export type Incoming = { payload: string } | { link: LibraryLink }

export function incomingLink(url: unknown, indexAddress: string | null = null): Incoming | null {
  const payload = routinePayloadFromUrl(url)
  if (payload) return { payload }
  const link = libraryLinkFromUrl(url, indexAddress)
  return link ? { link } : null
}

// The address put back on the plan, so the router does not keep a #/r/... it has no route for.
function addressToPlan() {
  try {
    history.replaceState(history.state, '', location.pathname + location.search + '#/plan')
  } catch {
    /* fine */
  }
}

// A web app opened at <server>/#/r/<payload> (the website's "Open in the web app"): read when this
// module loads, before the router turns the unknown route into /home, and the address put back on the plan.
let boot: Incoming | null = (() => {
  try {
    const p = routinePayloadFromUrl(globalThis.location?.href || '')
    if (p && globalThis.location.hash.startsWith('#/r/')) addressToPlan()
    return p ? { payload: p } : null
  } catch {
    return null
  }
})()

/** The link the app was opened with, once: the next call gets null. */
export function takeBootLink(): Incoming | null {
  const item = boot
  boot = null
  return item
}
export function _setBootLinkForTests(item: Incoming | null) {
  boot = item
}

/** Calls `take` for every routine or library link typed into the address bar later; a friend's
 *  routine leaves the address on the plan. Returns stop(). */
export function watchRoutineLinks(take: (item: Incoming) => void): () => void {
  const onHash = () => {
    const item = incomingLink(location.href)
    if (!item) return
    take(item)
    if ('payload' in item) addressToPlan()
  }
  window.addEventListener('hashchange', onHash)
  return () => window.removeEventListener('hashchange', onHash)
}
