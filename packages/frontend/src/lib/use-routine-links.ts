// Listens for routine links for the whole app (components/routine-share/routine-links.ts): the one
// the web app opened with, a later #/r/... in the address bar, and https://opengym.ch/r#...
// plus a whole library routine, https://opengym.ch/routines/<slug>/ (lib/library-link.js).
// One that arrives before the app is set up waits until it is. A React hook for the shell's
// ShellHooks island (migration-plan.md, S4; moved out of RoutineShare.tsx in C7a); goes in F1.
import { useEffect, useRef } from 'react'
import { BOOT_LINK, incomingLink, openIncoming, type Incoming } from '../components/routine-share/routine-links.ts'

export function useRoutineLinks(ready: boolean) {
  const readyRef = useRef(ready)
  const pending = useRef<Incoming | null>(BOOT_LINK)
  readyRef.current = ready
  useEffect(() => {
    const take = (item: Incoming) => {
      if (readyRef.current) void openIncoming(item)
      else pending.current = item
    }
    const got = (url: string) => {
      const item = incomingLink(url)
      if (item) {
        take(item)
        return 'payload' in item
      }
      return false
    }
    const onHash = () => {
      if (got(location.href)) {
        try {
          history.replaceState(history.state, '', location.pathname + location.search + '#/plan')
        } catch {
          /* fine */
        }
      }
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    if (!ready || !pending.current) return
    const item = pending.current
    pending.current = null
    setTimeout(() => openIncoming(item), 0)
  }, [ready])
}
