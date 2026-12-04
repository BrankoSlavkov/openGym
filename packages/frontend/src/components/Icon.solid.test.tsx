/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Icon: Lucide under the app's icon names, with the app's sizing and attributes, and
// openGym's own drawing where Lucide has no counterpart.
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import Icon, { ICON_NAMES } from './Icon.solid.tsx'
import { CUSTOM_ICONS, LUCIDE_ICONS } from './icon-lucide.solid.ts'
import { ICON_NAMES as PLAIN_ICON_NAMES } from './icon-names.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot | undefined
afterEach(() => {
  interact(() => root?.unmount())
  document.body.innerHTML = ''
})
const draw = (view: () => ReturnType<typeof Icon>) => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root!.render(view))
  return host
}

describe('Icon (Solid)', () => {
  it('knows every name of the plain list (icon-names.ts)', () => {
    expect([...ICON_NAMES].sort()).toEqual([...PLAIN_ICON_NAMES].sort())
  })

  it('draws a Lucide icon with the app class, name and sizing', () => {
    const svg = draw(() => <Icon name="flame" size={28} class="extra" />).querySelector('svg')!
    expect(svg.classList.contains('icn')).toBe(true)
    expect(svg.classList.contains('lucide')).toBe(true)
    expect(svg.classList.contains('extra')).toBe(true)
    expect(svg.getAttribute('data-icon')).toBe('flame')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.style.width).toBe('28px')
    expect(svg.querySelector('path')).not.toBeNull()
  })

  it("draws openGym's own icon where Lucide has none, and nothing for an unknown name", () => {
    const name = Object.keys(CUSTOM_ICONS)[0]!
    const svg = draw(() => <Icon name={name} />).querySelector('svg')!
    expect(svg.getAttribute('data-icon')).toBe(name)
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24')
    expect(svg.innerHTML).toBe(CUSTOM_ICONS[name])
    interact(() => root!.unmount())
    expect(draw(() => <Icon name="no-such-icon" />).querySelector('svg')).toBeNull()
  })

  it('follows a changing name', () => {
    const [name, setName] = createSignal('flame')
    const host = draw(() => <Icon name={name()} />)
    expect(host.querySelector('svg')!.getAttribute('data-icon')).toBe('flame')
    interact(() => setName('timer'))
    expect(host.querySelector('svg')!.getAttribute('data-icon')).toBe('timer')
    expect(host.querySelector('svg')!.classList.contains('lucide-timer')).toBe(true)
    expect(Object.keys(LUCIDE_ICONS).length).toBeGreaterThan(100)
  })
})
