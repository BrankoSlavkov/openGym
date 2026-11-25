// Test helper for Stats' picker rows and menu buttons (the chart of an exercise, the muscles'
// period): they open the shared picker sheet, which these tests render on their own and pick from.
import { bindUI } from '../components/ui.tsx'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot } from '../test-mount.ts'

bindUI(useUI)

const opener = (scope: ParentNode, title: string): HTMLButtonElement | undefined =>
  [...scope.querySelectorAll('button')].find(
    (b) =>
      b.querySelector('.lrow-t')?.textContent === title || (b.getAttribute('aria-label') || '').startsWith(title + ':'),
  )

function withSheet<T>(scope: ParentNode, title: string, fn: (host: HTMLDivElement | null) => T): T {
  const btn = opener(scope, title)
  if (!btn) return fn(null)
  void interact(() => btn.click())
  const sheet = useUI.getState().sheets.at(-1)
  if (!sheet) throw new Error('the ' + title + ' picker opened no sheet')
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  interact(() => root.render(sheet.render(() => {})))
  try {
    return fn(host)
  } finally {
    interact(() => root.unmount())
    host.remove()
    useUI.setState({ sheets: [] })
  }
}

/** The option labels of the picker named `title` in `scope`, [] when there is no such picker. */
export const pickerOptions = (scope: ParentNode, title: string): string[] =>
  withSheet(scope, title, (host) =>
    host ? [...host.querySelectorAll('.sect-b button')].map((b) => (b.textContent ?? '').trim()) : [],
  )

/** Opens the picker named `title` and picks the first option that starts with `label`. */
export const pickFrom = (scope: ParentNode, title: string, label: string): void =>
  withSheet(scope, title, (host) => {
    if (!host) throw new Error('no picker named ' + title)
    const opt = [...host.querySelectorAll<HTMLButtonElement>('.sect-b button')].find((b) =>
      (b.textContent ?? '').trim().startsWith(label),
    )
    if (!opt) throw new Error('no option ' + label + ' in ' + title)
    void interact(() => opt.click())
  })
