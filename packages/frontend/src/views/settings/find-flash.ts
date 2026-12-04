// A search hit on a Settings page: scroll its row
// (or button) into view and flash it once. A row that shows only once the page has heard back from
// the server (web push, the passkey list), or from a page still loading its chunk, is waited for a
// moment; still missing, the hit's `via` row, if it names one, is flashed instead, with a word on why.
// Returns the cleanup.

export function findFlash(el: HTMLElement, find: string, via: string | null, toast: (msg: string) => void): () => void {
  const named = (label: string) =>
    [...el.querySelectorAll('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === label) ||
    [...el.querySelectorAll('.btn')].find((b) => (b.textContent ?? '').trim() === label)
  const flash = (row: Element) => {
    row.classList.add('sp-flash')
    if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'center' })
    const timer = setTimeout(() => row.classList.remove('sp-flash'), 1900)
    return () => {
      clearTimeout(timer)
      row.classList.remove('sp-flash')
    }
  }
  const row = named(find)
  if (row) return flash(row)
  let done = false
  let stopFlash: (() => void) | undefined
  const mo: MutationObserver | null =
    typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          const r = named(find)
          if (r && !done) {
            done = true
            mo?.disconnect()
            clearTimeout(wait)
            stopFlash = flash(r)
          }
        })
      : null
  mo?.observe(el, { childList: true, subtree: true })
  const wait = setTimeout(() => {
    if (done) return
    done = true
    mo?.disconnect()
    const r = via && named(via)
    if (r) {
      stopFlash = flash(r)
      toast('Turn on push notifications first.')
    }
  }, 1500)
  return () => {
    done = true
    mo?.disconnect()
    clearTimeout(wait)
    stopFlash?.()
  }
}
