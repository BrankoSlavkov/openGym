// @vitest-environment happy-dom
// The way into Structural balance from Stats (Stats is React until D5; the screen itself is Solid,
// StructuralBalance.solid.test.tsx).
import React from 'react'
import { beforeEach, afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { DEF, useStore, type ProfileState } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import Stats from './Stats.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const navSpy = vi.fn()
vi.mock('../router/hooks.tsx', () => ({ useNavigate: () => navSpy }))

const clone = (value: ProfileState): ProfileState => JSON.parse(JSON.stringify(value))
const mounted: TestRoot[] = []
function render() {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(<Stats />))
  return host
}

beforeEach(() => {
  navSpy.mockClear()
  localStorage.clear()
  useUI.setState({ sheets: [] })
  const S = clone(DEF)
  S.workouts = [
    {
      id: 'w-0030',
      d: new Date().toISOString(),
      start: Date.now(),
      entries: [{ id: '0030', sets: [{ done: true, w: 100, r: 1 }] }],
    },
  ] as never
  useStore.setState({ S, user: null })
  document.body.innerHTML = ''
})

afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach((root) => root.unmount())
  })
})

describe('the way in from Stats', () => {
  it("is a row in Stats' list of pages that opens the screen, once there is a workout to read", () => {
    const host = render()
    const row = [...host.querySelectorAll<HTMLButtonElement>('[data-stats-links] button')].find(
      (b) => b.querySelector<HTMLElement>('.lrow-t')?.textContent === 'Structural balance',
    )
    expect(row).toBeTruthy()
    expect(requiredTestValue(row).textContent).toContain('See which lift is holding back the rest.')
    interact(() => requiredTestValue(row).click())
    expect(navSpy).toHaveBeenCalledWith('/structural-balance')
  })

  it('is not offered before the first workout', () => {
    useStore.setState({ S: clone(DEF), user: null })
    const host = render()
    expect(host.textContent).not.toContain('Structural balance')
  })
})
