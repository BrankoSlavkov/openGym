/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid body map and its thumbnail (migration-plan.md, D5a): the cases of BodyMap.test.tsx and
// MiniBodyMap.test.tsx, the same shapes as the React map, and shapes that stay put when levels change.
import { createElement } from 'react'
import { createSignal } from 'solid-js'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import BodyMap, { BodyMapLegend } from './BodyMap.solid.tsx'
import MiniBodyMap from './MiniBodyMap.solid.tsx'
import ReactBodyMap from './BodyMap.tsx'
import type { BodyMapOptions } from './body-map-core.ts'
import type { RoutineSlot } from '../lib/domain-types.ts'
import { $, $$, must } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'
import { svgShape } from './chart-parity.test-util.ts'

let host: HTMLDivElement, root: TestRoot
// Imported ahead, so the waits below cover drawing and not the module load (see BodyMap.test.tsx).
beforeAll(() => import('../lib/body-geometry.ts'))
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

async function drawn(view: Renderable) {
  await interactAsync(() => root.render(view))
  await vi.waitFor(async () => {
    await interactAsync(() => {})
    expect($$(host, '.bm-v')).toHaveLength(2)
  })
}
const draw = (props: BodyMapOptions = {}) => drawn(() => <BodyMap load={{ chest: 2 }} {...props} />)
const chest = () => $<SVGPathElement>(host, '.bm-m[aria-label="Chest"]')

describe('BodyMap (Solid)', () => {
  it.each<[string, BodyMapOptions]>([
    ['a still map', { load: { chest: 12, triceps: 4, 'side-delts': 6 } }],
    [
      'a tappable map, female, several picked',
      { load: { chest: 2 }, body: 'female', selected: ['chest', 'biceps'], onMuscle: () => {} },
    ],
    ['ready-made levels', { levels: { quadriceps: 3 } }],
  ])('draws the shapes the React map draws: %s', async (_name, props) => {
    await drawn(() => <BodyMap {...props} />)
    const other = document.createElement('div')
    const react = mountRoot(other)
    await interactAsync(() => react.render(createElement(ReactBodyMap, props)))
    expect($$(other, '.bm-m').length).toBeGreaterThan(20)
    expect(svgShape(host)).toEqual(svgShape(other))
    interact(() => react.unmount())
  })

  it('keeps a map without taps an image with no controls', async () => {
    await draw()
    expect($$(host, 'svg[role="img"]')).toHaveLength(2)
    expect(host.querySelector('[role="button"]')).toBeNull()
  })

  it.each(['Enter', ' '])('activates a muscle once with %s', async (key) => {
    const onMuscle = vi.fn()
    await draw({ onMuscle })
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    interact(() => chest().dispatchEvent(event))
    expect(onMuscle.mock.calls).toEqual([['chest']])
    expect(event.defaultPrevented).toBe(key === ' ')
  })

  it('has one button per muscle, and every shape takes the tap', async () => {
    const onMuscle = vi.fn()
    await draw({ onMuscle })
    const names = $$(host, '[role="button"]').map((b) => b.getAttribute('aria-label'))
    expect(names.length).toBeGreaterThan(10)
    expect(new Set(names).size).toBe(names.length)
    const extra = must($$<SVGPathElement>(host, '.bm-m').find((p) => !p.hasAttribute('role')))
    expect(extra.getAttribute('aria-hidden')).toBe('true')
    interact(() => extra.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(onMuscle).toHaveBeenCalledTimes(1)
  })

  it('keeps its shapes when the load and the selection change', async () => {
    const [load, setLoad] = createSignal<Record<string, number>>({ chest: 2 })
    const [selected, setSelected] = createSignal<string | null>(null)
    await drawn(() => <BodyMap load={load()} selected={selected()} onMuscle={() => {}} />)
    const path = chest()
    expect(path.getAttribute('class')).toBe('bm-m l4')
    expect(path.getAttribute('aria-pressed')).toBe('false')
    interact(() => {
      setLoad({ biceps: 2 })
      setSelected('chest')
    })
    expect(chest()).toBe(path)
    expect(path.getAttribute('class')).toBe('bm-m l0 sel')
    expect(path.getAttribute('aria-pressed')).toBe('true')
  })

  it('labels the legend direction', () => {
    interact(() => root.render(() => <BodyMapLegend />))
    expect($(host, '.hm-legend').getAttribute('aria-label')).toBe('Less More')
  })
})

describe('MiniBodyMap (Solid)', () => {
  const slot = (id: string, muscleWeights: Record<string, number>) =>
    ({ id, sets: 3, muscleWeights }) as unknown as RoutineSlot
  const bench = { ex: [slot('bench', { chest: 1, triceps: 0.4 })] }
  const squat = { ex: [slot('squat', { quadriceps: 1, gluteal: 0.5 })] }

  it("adds up a day's routines, out of the screen reader's way", async () => {
    await drawn(() => <MiniBodyMap routines={[bench, squat]} body="male" tour="plan-body" />)
    const wrap = $(host, '.bm-mini-wrap')
    expect(wrap.getAttribute('aria-hidden')).toBe('true')
    expect(wrap.getAttribute('data-tour')).toBe('plan-body')
    expect($$(wrap, '.bodymap.bm-mini .bm-m.l4').length).toBeGreaterThan(1)
  })

  it('draws nothing for a routine without exercises, and a map once it has one', async () => {
    const [routines, setRoutines] = createSignal<{ ex: RoutineSlot[] }[]>([{ ex: [] }])
    interact(() => root.render(() => <MiniBodyMap routines={routines()} body="male" />))
    expect(host.children).toHaveLength(0)
    interact(() => setRoutines([bench]))
    expect(host.querySelector('.bm-mini-wrap')).not.toBeNull()
  })
})
