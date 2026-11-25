// Picking a day in a DateField the way a person does: tap the field, tap the month title, step to
// the year, tap the month, tap the day. Tests mount sheets by hand (sheet.render(close)), so the
// picker sheet the tap opens is mounted here the same way and torn down afterwards.
//
//   pickDate(host.querySelector('[data-datefield]'), '2026-08-18') // true when the day could be picked
//   dateValue(host)                                                 // the ISO value shown
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useUI } from '../store/useUI.ts'

const dateFields = (host: ParentNode) => [...host.querySelectorAll<HTMLInputElement>('[data-datefield]')]
export const dateValue = (host: ParentNode, i = 0): string | null => dateFields(host)[i]?.value ?? null

export function pickDate(field: HTMLElement | null | undefined, iso: string): boolean {
  if (!field) throw new Error('pickDate: no date field')
  act(() => {
    field.click()
  })
  const sheet = useUI.getState().sheets.at(-1)
  if (!sheet) throw new Error('pickDate: the field opened no sheet')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = createRoot(host)
  const close = () => useUI.getState().closeSheet(sheet.id)
  act(() => root.render(sheet.render(close)))
  const q = (sel: string) => host.querySelector<HTMLButtonElement>(sel)
  const y = +iso.slice(0, 4),
    m = +iso.slice(5, 7) - 1
  act(() => {
    q('[data-datep-title]')?.click()
  })
  for (let guard = 0; guard < 200; guard++) {
    const at = Number(q('[data-year]')?.dataset.year)
    if (Number.isNaN(at)) break
    if (at === y) break
    const btn = host.querySelectorAll<HTMLButtonElement>('.datep-head .iconbtn')[at > y ? 0 : 1]
    if (!btn || btn.disabled) break
    act(() => {
      btn.click()
    })
  }
  const month = q('[data-year="' + y + '"] [data-month="' + m + '"]')
  let ok = false
  if (month && !month.disabled) {
    act(() => {
      month.click()
    })
    const day = q('[data-iso="' + iso + '"]')
    if (day && !day.disabled) {
      act(() => {
        day.click()
      })
      ok = true
    }
  }
  if (useUI.getState().sheets.some((s) => s.id === sheet.id))
    act(() => {
      close()
    })
  act(() => root.unmount())
  host.remove()
  return ok
}
