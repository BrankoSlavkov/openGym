// Picking a day in a DateField the way a person does: tap the field, tap the month title, step to
// the year, tap the month, tap the day. Tests mount sheets by hand (sheet.render(close)), so the
// picker sheet the tap opens is mounted here the same way and torn down afterwards. Works for both
// the React DateField and the Solid one.
//
//   pickDate(host.querySelector('[data-datefield]'), '2026-08-18') // true when the day could be picked
//   dateValue(host)                                                 // the ISO value shown
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot } from '../test-mount.ts'

const dateFields = (host: ParentNode) => [...host.querySelectorAll<HTMLInputElement>('[data-datefield]')]
export const dateValue = (host: ParentNode, i = 0): string | null => dateFields(host)[i]?.value ?? null

export function pickDate(field: HTMLElement | null | undefined, iso: string): boolean {
  if (!field) throw new Error('pickDate: no date field')
  interact(() => {
    field.click()
  })
  const sheet = useUI.getState().sheets.at(-1)
  if (!sheet) throw new Error('pickDate: the field opened no sheet')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  const close = () => useUI.getState().closeSheet(sheet.id)
  // A Solid DateField (DateField.solid.tsx) opens a Solid picker: drawn from its view.
  const view = sheet.view
  interact(() => root.render(view ? () => view(close) : sheet.render(close)))
  const q = (sel: string) => host.querySelector<HTMLButtonElement>(sel)
  const y = +iso.slice(0, 4),
    m = +iso.slice(5, 7) - 1
  interact(() => {
    q('[data-datep-title]')?.click()
  })
  for (let guard = 0; guard < 200; guard++) {
    const at = Number(q('[data-year]')?.dataset.year)
    if (Number.isNaN(at)) break
    if (at === y) break
    const btn = host.querySelectorAll<HTMLButtonElement>('.datep-head .iconbtn')[at > y ? 0 : 1]
    if (!btn || btn.disabled) break
    interact(() => {
      btn.click()
    })
  }
  const month = q('[data-year="' + y + '"] [data-month="' + m + '"]')
  let ok = false
  if (month && !month.disabled) {
    interact(() => {
      month.click()
    })
    const day = q('[data-iso="' + iso + '"]')
    if (day && !day.disabled) {
      interact(() => {
        day.click()
      })
      ok = true
    }
  }
  if (useUI.getState().sheets.some((s) => s.id === sheet.id))
    interact(() => {
      close()
    })
  interact(() => root.unmount())
  host.remove()
  return ok
}
