/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// gm-tools (1.4.5): Stats → More → Tools, filled in from the log (Solid).
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Tools from './Tools.solid.tsx'
import { DEF, useStore } from '../store/useStore.ts'
import { estimate1RM } from '../lib/onerm.ts'
import { dots } from '../lib/calculators.ts'
import { typeInto } from '../components/sheets/top-sheet.test-util.ts'
import { sameLog } from './tools/tools-model.ts'
import { setNav } from '../lib/nav.ts'
import { requiredTestValue } from '../test-required.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(() => Promise.resolve({})), appBase: () => '/', remoteAuth: () => null }))

let root: TestRoot | null = null
let container: HTMLDivElement | null = null
afterEach(() => {
  if (root) interact(() => requiredTestValue(root).unmount())
  container?.remove()
  container = null
  root = null
})

function mount(patch = {}) {
  const S = structuredClone(DEF)
  Object.assign(S, { unit: 'kg', sex: 'male' }, patch)
  const wo = (d: string, id: string, w: number, r: number) => ({
    id: d + id,
    d,
    start: new Date(d + 'T17:00:00').getTime(),
    entries: [{ id, target: { mode: 'reps', sets: 1, reps: r }, sets: [{ w, r, done: true }] }],
  })
  S.workouts = [
    wo('2026-10-01', '0043', 140, 5),
    wo('2026-10-02', '0025', 100, 5),
    wo('2026-10-03', '0032', 180, 5),
    wo('2026-10-04', '0025', 100, 3),
  ] as never
  S.bodyweight = [{ d: '2026-10-04', w: 90 }] as never
  useStore.setState({ S, user: null })
  container = document.createElement('div')
  document.body.appendChild(container)
  root = mountRoot(container)
  interact(() => requiredTestValue(root).render(() => <Tools />))
  return container
}

describe('Tools page', () => {
  it('fills the % table from the most logged lift and the scores from the big three', () => {
    const host = mount()
    const pct = requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-pct"]'))
    expect(requiredTestValue(pct.querySelector<HTMLElement>('.chip.on')).textContent.toLowerCase()).toContain('bench')
    const first = requiredTestValue(pct.querySelector<HTMLElement>('tbody tr'))
    // 100 × 5 Epley is 116.7, which a 2.5 kg grid loads as 115.
    expect(estimate1RM(100, 5)).toBe(116.7)
    expect(first.textContent).toContain('115')
    const total =
      Math.round(
        (requiredTestValue(estimate1RM(140, 5)) +
          requiredTestValue(estimate1RM(100, 5)) +
          requiredTestValue(estimate1RM(180, 5))) *
          2,
      ) / 2
    const tiles = [...host.querySelectorAll<HTMLElement>('[aria-labelledby="tools-scores"] .tile')]
    expect(tiles[0].textContent).toContain(String(Math.round(requiredTestValue(dots(total, 90)) * 10) / 10))
  })

  it('asks for a height before the body numbers, and uses one when stored', () => {
    let host = mount()
    expect(requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-body"]')).textContent).toContain(
      'Add your height once',
    )
    interact(() => requiredTestValue(root).unmount())
    host.remove()

    host = mount({ heightCm: 180 })
    const body = requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-body"]'))
    expect(requiredTestValue(body.querySelector<HTMLElement>('.tile')).textContent).toContain('27.8')
    expect(body.textContent).not.toContain('Add your height once')
  })

  it('saves a typed height without working the 1RMs out again, and follows a new log', () => {
    const host = mount()
    const body = requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-body"]'))
    const before = useStore.getState().S
    interact(() => typeInto(body.querySelector('input'), '180'))
    const after = useStore.getState().S
    expect(after.heightCm).toBe(180)
    expect(sameLog(before, after)).toBe(true)
    expect(requiredTestValue(body.querySelector<HTMLElement>('.tile')).textContent).toContain('27.8')

    const pct = requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-pct"]'))
    interact(() =>
      useStore.getState().update((s) => {
        requiredTestValue(s.workouts[3]?.entries?.[0]?.sets?.[0]).w = 200
      }),
    )
    expect(sameLog(after, useStore.getState().S)).toBe(false)
    expect(pct.textContent).toContain('from 200 kg × 3')
  })

  it('works out a pace, and follows a typed time', () => {
    const host = mount()
    const pace = requiredTestValue(host.querySelector<HTMLElement>('[aria-labelledby="tools-pace"]'))
    expect(requiredTestValue(pace.querySelector<HTMLElement>('.tools-big')).textContent).toBe('5:00 /km')
    const input = requiredTestValue(pace.querySelector<HTMLInputElement>('input.field'))
    interact(() => {
      input.value = '20:00'
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(requiredTestValue(pace.querySelector<HTMLElement>('.tools-big')).textContent).toBe('4:00 /km')
  })

  it('the back chevron goes to Stats', () => {
    const go = vi.fn()
    setNav(go)
    const host = mount()
    interact(() => requiredTestValue(host.querySelector<HTMLElement>('.iconbtn')).click())
    expect(go).toHaveBeenCalledWith('/stats')
  })
})
