/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type SolidView, type TestRoot } from '../test-mount.ts'
import { buttonIn, typeInto, unmountAll } from './sheets/top-sheet.test-util.ts'
import { StreakIconPicker } from './StreakIconPicker.solid.tsx'

const mounted: TestRoot[] = []
function mount(view: SolidView) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}

beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null })
})
afterEach(() => {
  unmountAll(mounted)
  document.body.replaceChildren()
})

describe('your own streak flame and freeze', () => {
  it('the picker stores an icon, an emoji with its colour, and resets', () => {
    const el = mount(() => <StreakIconPicker kind="flame" />)
    const heart = el.querySelector<HTMLElement>('.sip-grid [aria-label="Heart"]')
    interact(() => requiredTestValue(heart).click())
    expect(useStore.getState().S.flameIcon).toEqual({ k: 'icon', v: 'heart', c: '#ff375f' })
    expect(requiredTestValue(heart).getAttribute('aria-checked')).toBe('true')
    const input = el.querySelector('.sip-input')
    interact(() => typeInto(input, 'nope'))
    expect(el.querySelector('.sip-bad')).toBeTruthy()
    expect(requiredTestValue(useStore.getState().S.flameIcon).v).toBe('heart')
    interact(() => typeInto(input, '🌶️'))
    const v = useStore.getState().S.flameIcon
    expect(requiredTestValue(v).k).toBe('emoji')
    expect(requiredTestValue(v).v).toBe('🌶️')
    expect(requiredTestValue(v).c).toMatch(/^#[0-9a-f]{6}$/)
    interact(() => requiredTestValue(buttonIn(el, 'Reset to default')).click())
    expect(useStore.getState().S.flameIcon).toBeUndefined()
  })
})
