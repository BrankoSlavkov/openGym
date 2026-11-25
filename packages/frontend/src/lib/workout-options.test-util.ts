// Tests: a saved workout's once-in-a-while actions (date & time, duration, save as routine,
// sharing, export, Delete) sit behind the detail sheet's "Workout options" row since v1.4.4.
// Opens that menu the way a tap does and returns its row with this label, ready to click.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { useUI } from '../store/useUI.ts'

export function workoutOption(host: ParentNode, label: string): HTMLElement | undefined {
  const row = host.querySelector<HTMLElement>('[data-tour="wd-options"]')
  if (!row) throw new Error('no Workout options row')
  void act(() => row.click())
  const sheet = useUI.getState().sheets.at(-1)
  if (!sheet) throw new Error('no sheet opened')
  const menu = document.createElement('div')
  document.body.appendChild(menu)
  act(() => createRoot(menu).render(sheet.render(() => useUI.getState().closeSheet(sheet.id))))
  return [...menu.querySelectorAll<HTMLElement>('.menu-item')].find((el) => el.querySelector('.tt')?.textContent === label)
}
