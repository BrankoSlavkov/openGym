import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { useUI } from './store/useUI.ts'
import { menuSheet, type MenuOptions } from './components/sheets/MenuSheet.tsx'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

const mounted: TestRoot[] = []

// QA 1.3.9: "Convert To Lb?" — the menu title was title-cased whatever it said.
describe('menu sheet title', () => {
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((root) => root.unmount())
    })
  })
  const titleOf = (opts: MenuOptions) => {
    useUI.setState({ sheets: [] })
    menuSheet({ items: [], ...opts })
    const sheet = useUI.getState().sheets.at(-1)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    mounted.push(root)
    interact(() =>
      root.render(() => requiredTestValue(sheet).view(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))),
    )
    return host.querySelector<HTMLElement>('h3')
  }
  it('shows a sentence as written', () => {
    expect(requiredTestValue(titleOf({ title: 'Convert to lb?' })).className).toBe('')
  })
  it('still title-cases an exercise name when asked to', () => {
    expect(requiredTestValue(titleOf({ title: 'barbell curl', titleClass: 'capitalize' })).className).toBe('capitalize')
  })
})
