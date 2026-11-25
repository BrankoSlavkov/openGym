// Every opened sheet gets a history entry, so Android's back dismisses it instead of leaving the
// page (issue #63). Framework-free; the sheet host (components/Modals.solid.tsx) calls `count`
// when the number of sheets changes and `pop` on popstate. Moved from Modals.tsx in A2.
//
// The pushed-entry count and each sheet's live entry are kept explicitly: the sheet count cannot
// tell whether popstate already spent an entry (a locked sheet) or whether several opened at once.

export function createSheetHistory() {
  let prevLen = 0
  let suppressPop = false
  let pushed = 0
  const entries: { openedAt: string; live: boolean }[] = []

  /** The number of open sheets changed to `n`: push an entry per new one, rewind for closed ones. */
  function count(n: number) {
    const prev = prevLen
    prevLen = n
    if (n > prev) {
      for (let i = prev; i < n; i++) {
        entries.push({ openedAt: location.href, live: true })
        // Numbered one past the page's, as the router numbers a push: a page that takes this entry
        // over (closeThenNav) or is pushed after it gets its index from it, and Settings' back reads
        // it to tell whether there is a page to go back to (router/app-history.ts).
        const st: unknown = history.state
        const idx = st && typeof st === 'object' && '__TSR_index' in st ? st.__TSR_index : undefined
        const key = Math.random().toString(36).slice(2, 10)
        history.pushState(
          typeof idx === 'number'
            ? { openGymSheet: true, __TSR_index: idx + 1, key, __TSR_key: key }
            : { openGymSheet: true },
          '',
        )
        pushed++
      }
    } else if (n < prev) {
      const closed = entries.splice(n, prev - n)
      const rewind = closed.filter(
        (e) => e.live && !(typeof e.openedAt === 'string' && location.href !== e.openedAt),
      ).length
      if (rewind > 0) {
        pushed = Math.max(0, pushed - rewind)
        suppressPop = true
        history.go(-rewind)
      }
      // Entries skipped because the app moved on stay counted in `pushed` until a later popstate
      // consumes them with no sheet of their own.
    }
  }

  /** A popstate: true when it spent a sheet's entry, so the top sheet (unless locked) closes. */
  function pop(): boolean {
    if (suppressPop) {
      suppressPop = false
      return false
    }
    if (pushed <= 0) return false
    pushed--
    // The browser has spent one pushed entry: mark the latest live one spent, even when its sheet
    // is locked; with none this is a moved-on leak, accounted for by the counter above.
    for (let i = entries.length - 1; i >= 0; i--) {
      const e = entries[i]
      if (e?.live) {
        e.live = false
        break
      }
    }
    return true
  }

  return { count, pop }
}
