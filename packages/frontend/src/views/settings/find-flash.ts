// A search hit on a Settings page (migration-plan.md, D4; was the React useFindFlash): scroll its row
// (or button) into view and flash it once. A row that shows only once the page has heard back from
// the server (web push, the passkey list), or from a page still loading its chunk, is waited for a
// moment; still missing, the hit's `via` row, if it names one, is flashed instead, with a word on why.
// Returns the cleanup.

export function findFlash(el: HTMLElement, find: string, via: string | null, toast: (msg: string) => void): () => void {
  const named = (label: string) =>
    [...el.querySelectorAll('.lrow')].find((r) => r.querySelector('.lrow-t')?.textContent === label) ||
    [...el.querySelectorAll('.btn')].find((b) => (b.textContent ?? '').trim() === label)
  let tm: ReturnType<typeof setTimeout> | undefined
  const flash = (row: Element) => {
    row.classList.add('sp-flash')
    if (typeof row.scrollIntoView === 'function') row.scrollIntoView({ block: 'center' })
    tm = setTimeout(() => row.classList.remove('sp-flash'), 1900)
  }
  const row = named(find)
  if (row) {
    flash(row)
    return () => clearTimeout(tm)
  }
  let done = false
  const mo: MutationObserver | null =
    typeof MutationObserver === 'function'
      ? new MutationObserver(() => {
          const r = named(find)
          if (r && !done) {
            done = true
            mo?.disconnect()
            clearTimeout(wait)
            flash(r)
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
      flash(r)
      toast('Turn on push notifications first.')
    }
  }, 1500)
  return () => {
    done = true
    mo?.disconnect()
    clearTimeout(wait)
    clearTimeout(tm)
  }
}
