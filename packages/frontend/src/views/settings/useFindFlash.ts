import { useEffect, type RefObject } from 'react'

// A search hit: scroll its row (or button) into view and flash it once. A row that shows only
// once the page has heard back from the server (web push, the passkey list) is waited for a
// moment; still missing, the hit's `via` row, if it names one, is flashed instead, with a word
// on why.
export function useFindFlash(
  body: RefObject<HTMLDivElement | null>,
  find: string | null,
  via: string | null,
  toast: (msg: string) => void,
) {
  useEffect(() => {
    if (!find || !body.current) return
    const el = body.current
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
  }, [find])
}
