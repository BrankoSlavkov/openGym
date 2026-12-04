/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Your own flame and freeze (components/StreakIconPicker.jsx) replacing the defaults everywhere.
// The streak explained in the calendar: components/sheets/CalendarSheet.streak.solid.test.tsx (B2).
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { StreakFlame, Freezes } from './Streak.solid.tsx'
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
})
