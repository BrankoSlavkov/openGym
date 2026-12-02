/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { requiredTestValue } from '../test-required.ts'
// Your own flame and freeze (components/StreakIconPicker.jsx) replacing the defaults everywhere.
// The streak explained in the calendar: components/sheets/CalendarSheet.streak.solid.test.tsx (B2).
import { createElement } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { StreakFlame, Freezes } from './Streak.solid.tsx'
import { StreakIconPicker } from './StreakIconPicker.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mounted: TestRoot[] = []
const mount = (node: import('../test-mount.ts').Renderable) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(node))
  return host
}
beforeEach(() => {
  useUI.setState({ sheets: [] })
  useStore.setState({ S: structuredClone(DEF), user: null, tourSandbox: false })
  document.body.innerHTML = ''
})
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((r) => r.unmount())
  })
})

describe('your own flame and freeze', () => {
  it('replaces the drawn flame and the snowflake, and Reset brings them back', () => {
    const el = mount(() => (
      <>
        <StreakFlame />
        <Freezes n={1} />
      </>
    ))
    expect(el.querySelector<HTMLElement>('svg.flame')).toBeTruthy()
    interact(() =>
      useStore.getState().update((s) => {
        s.flameIcon = { k: 'icon', v: 'bolt', c: '#ffc93c' }
        s.freezeIcon = { k: 'emoji', v: '🧊', c: '#88ccee' }
      }),
    )
    expect(el.querySelector<HTMLElement>('svg.flame')).toBe(null)
    expect(el.querySelector('.flame-own [data-icon="bolt"]')).toBeTruthy()
    expect($(el, '.frz.on .frz-own .own-e').textContent).toBe('🧊')
    // A freeze still to earn stays the plain outline.
    expect(el.querySelector('.frz:not(.on) [data-icon="snowflake"]')).toBeTruthy()
    interact(() =>
      useStore.getState().update((s) => {
        delete s.flameIcon
        delete s.freezeIcon
      }),
    )
    expect(el.querySelector<HTMLElement>('svg.flame')).toBeTruthy()
  })

  it('the picker stores an icon, an emoji with its colour, and resets', () => {
    const el = mount(createElement(StreakIconPicker, { kind: 'flame', close: () => {} }))
    const heart = el.querySelector<HTMLElement>('.sip-grid [aria-label="Heart"]')
    interact(() => requiredTestValue(heart).click())
    expect(useStore.getState().S.flameIcon).toEqual({ k: 'icon', v: 'heart', c: '#ff375f' })
    expect(requiredTestValue(heart).getAttribute('aria-checked')).toBe('true')
    const input = el.querySelector<HTMLElement>('.sip-input')
    // oxlint-disable-next-line typescript/unbound-method -- The mock method is inspected or restored here; it is not called without its receiver.
    const set = requiredTestValue(Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')).set
    interact(() => {
      requiredTestValue(set).call(input, 'nope')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(el.querySelector<HTMLElement>('.sip-bad')).toBeTruthy()
    expect(requiredTestValue(useStore.getState().S.flameIcon).v).toBe('heart')
    interact(() => {
      requiredTestValue(set).call(input, '🌶️')
      requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
    })
    const v = useStore.getState().S.flameIcon
    expect(requiredTestValue(v).k).toBe('emoji')
    expect(requiredTestValue(v).v).toBe('🌶️')
    expect(requiredTestValue(v).c).toMatch(/^#[0-9a-f]{6}$/)
    interact(() =>
      requiredTestValue([...el.querySelectorAll('button')].find((b) => b.textContent === 'Reset to default')).click(),
    )
    expect(useStore.getState().S.flameIcon).toBeUndefined()
  })
})
