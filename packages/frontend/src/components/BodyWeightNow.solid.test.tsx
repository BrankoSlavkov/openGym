/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The body-weight summary in Solid: the latest weigh-in with its unit and change, nothing at all
// before the first weigh-in, and the change hidden when the weight did not move.
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import BodyWeightNow from './BodyWeightNow.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})
const draw = (bodyweight: { d: string; w: number }[]) =>
  interact(() => root.render(() => <BodyWeightNow S={{ bodyweight, unit: 'kg' }} />))

describe('BodyWeightNow (Solid)', () => {
  it('draws nothing without a weigh-in', () => {
    draw([])
    expect(host.innerHTML).toBe('')
  })
  it('the latest weight, its unit and the change since the one before', () => {
    draw([
      { d: '2026-11-01', w: 80 },
      { d: '2026-11-02', w: 79.5 },
    ])
    expect(host.querySelector('.big')!.textContent).toBe('79.5 kg')
    expect(host.querySelector('svg[data-icon="arrowDown"]')).not.toBeNull()
    expect(host.querySelector('.small.row')!.textContent).toBe('0.5')
  })
  it('no change shown when the weight did not move', () => {
    draw([
      { d: '2026-11-01', w: 80 },
      { d: '2026-11-02', w: 80 },
    ])
    expect(host.querySelector('svg[data-icon="arrowDown"], svg[data-icon="arrowUp"]')).toBeNull()
  })
})
