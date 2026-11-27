/** @jsxImportSource @solidjs/web */
import { legacyProfileFixture, legacyMissingEmoji } from './profile.test-util.ts'
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Q11 (Discord, D#858): routines in folders. Loose ones on top, each folder a header that folds
// its routines away, Archive folded to begin with, the choice remembered on the device.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useStore } from '../store/useStore.ts'
import Plan from './Plan.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../lib/nav.ts', async (orig) => ({ ...(await orig<object>()), nav: vi.fn() }))
vi.mock('../components/sheets/solid-sheets-lazy.ts', async (orig) => ({
  ...(await orig<object>()),
  dayAssignSheet: vi.fn(),
  starterPlanSheet: vi.fn(),
}))
vi.mock('../components/sheets/MenuSheet.solid.tsx', async (orig) => ({ ...(await orig<object>()), menuSheet: vi.fn() }))
vi.mock('../components/sheets/ConfirmSheet.solid.tsx', async (orig) => ({
  ...(await orig<object>()),
  confirmSheet: vi.fn(),
}))
vi.mock('../components/sheets/plan-file.ts', async (orig) => ({
  ...(await orig<object>()),
  planHasRoutines: () => true,
  exportPlanFile: vi.fn(),
  importPlanFile: vi.fn(),
}))
vi.mock('./plan/react-plan-parts.ts', async (orig) => ({ ...(await orig<object>()), printWholePlan: vi.fn() }))

const routine = (id: string, name: string, folder?: string) => ({
  id,
  name,
  emoji: legacyMissingEmoji,
  ex: [{ id: '0025' }],
  ...(folder ? { folder } : {}),
})
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  localStorage.clear()
  localStorage.setItem('gym_plan_view', 'routines')
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  useStore.setState((s) => ({
    S: legacyProfileFixture({
      ...requiredTestValue(s.S),
      routines: [
        routine('a', 'Push A', 'Block 2'),
        routine('b', 'Mobility'),
        routine('c', 'Old legs', 'Archive'),
        routine('d', 'Pull A', 'Block 2'),
      ],
      week: {},
      dayPlan: {},
    }),
    user: null,
  }))
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
})

const mount = () => interact(() => root.render(() => <Plan />))
const names = () =>
  [...host.querySelectorAll<HTMLElement>('.plan-routines .plan-routine .tt')].map((e) => e.textContent)
const folder = (name: string) =>
  [...host.querySelectorAll<HTMLElement>('.plan-folder')].find((b) => b.textContent.includes(name))
const click = (el: { dispatchEvent: (arg0: MouseEvent) => void }) =>
  interact(() => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })

describe('routine folders in Plan', () => {
  it('lists loose routines first, then each folder; Archive starts folded', () => {
    void mount()
    expect(names()).toEqual(['Mobility', 'Push A', 'Pull A'])
    expect(requiredTestValue(folder('Block 2')).getAttribute('aria-expanded')).toBe('true')
    expect(requiredTestValue(folder('Archive')).getAttribute('aria-expanded')).toBe('false')
  })

  it('folds and unfolds a folder, and remembers it', () => {
    void mount()
    click(requiredTestValue(folder('Block 2')))
    expect(names()).toEqual(['Mobility'])
    click(requiredTestValue(folder('Archive')))
    expect(names()).toEqual(['Mobility', 'Old legs'])
    void interact(() => root.unmount())
    root = mountRoot(host)
    void mount()
    expect(names()).toEqual(['Mobility', 'Old legs'])
  })
})
