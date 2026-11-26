/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// What the Coach sees, in Solid (migration-plan.md, C6): the switches write S.coach.share, web
// research needs the admin, and the intake's rows switch the same categories.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { DEF, useStore } from '../store/useStore.ts'
import CoachSeesSection from './CoachSees.solid.tsx'
import OptionalRows from './coach-sees/OptionalRows.solid.tsx'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  useStore.setState({
    S: { ...structuredClone(DEF), coach: { profile: { notes: 'likes squats' }, share: {} } },
    config: { coach: { web: false } },
    user: null,
    pushState: async () => {},
  } as never)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
const switches = () => [...host.querySelectorAll<HTMLButtonElement>('[role="switch"]')]

describe('what the Coach sees (Solid)', () => {
  it('health starts off, a switch writes S.coach.share, web needs the admin', () => {
    interact(() => root.render(() => <CoachSeesSection />))
    expect(switches().map((s) => s.getAttribute('aria-checked'))).toEqual(['true', 'true', 'false', 'false'])
    expect(requiredTestValue(switches()[3]).disabled).toBe(true)
    expect(host.textContent).toContain('Your server’s admin hasn’t switched this on.')
    interact(() => requiredTestValue(switches()[2]).click())
    expect(requiredTestValue(requiredTestValue(useStore.getState().S.coach).share).health).toBe(true)
    expect(requiredTestValue(switches()[2]).getAttribute('aria-checked')).toBe('true')
  })

  it('web research can be switched on once the admin allows it', () => {
    useStore.setState({ config: { coach: { web: true } } } as never)
    interact(() => root.render(() => <CoachSeesSection />))
    const web = requiredTestValue(host.querySelector<HTMLButtonElement>('[aria-label="Search the web"]'))
    expect(web.disabled).toBe(false)
    interact(() => web.click())
    expect(requiredTestValue(useStore.getState().S.coach).web).toBe(true)
    expect(web.getAttribute('aria-checked')).toBe('true')
  })

  it("the intake's rows switch the same categories", () => {
    interact(() => root.render(() => <OptionalRows />))
    expect(switches()).toHaveLength(3)
    interact(() => requiredTestValue(switches()[0]).click())
    expect(requiredTestValue(useStore.getState().S.coach).share).toMatchObject({ records: false })
    expect(requiredTestValue(switches()[0]).getAttribute('aria-checked')).toBe('false')
  })
})
