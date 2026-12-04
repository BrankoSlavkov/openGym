/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid Stats bars (migration-plan.md, D5a): a BarRow (fill, target band, plan tick, value), a
// StackBar (one 100% bar, its key carrying every figure) and the legend whose swatches are the marks.
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { BarRow, ChartLegend, StackBar } from './StatBars.solid.tsx'
import { $, $$ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type Renderable, type TestRoot } from '../test-mount.ts'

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
const draw = (view: Renderable) => interact(() => root.render(view))

const parts = [
  { key: '0', label: 'RIR 0', n: 3, share: 0.75, color: 'var(--gold-ink)', opacity: 1 },
  { key: '1', label: 'RIR 1', n: 1, share: 0.25, color: 'var(--gold-ink)', opacity: 0.72 },
  { key: '4', label: 'RIR 4+', n: 0, share: 0, color: 'var(--label-3)' },
]
const fmtValue = (p: { n: number; share: number }) => (p.n ? p.n + ' · ' + Math.round(p.share * 100) + '%' : '–')

describe('BarRow (Solid)', () => {
  it('places the fill, the band and the tick on the row scale, from the inline start, and passes attributes on', () => {
    const props = {
      label: 'Chest',
      value: '8 / 10–20',
      fill: 0.4,
      band: [0.5, 1] as const,
      tick: 0.6,
      tone: 'below',
      ariaLabel: 'Chest: 8 sets',
      'data-muscle': 'chest',
    }
    draw(() => <BarRow {...props} />)
    const row = $(host, '.sbar-row')
    expect(row.className).toBe('sbar-row below')
    expect(row.getAttribute('role')).toBe('group')
    expect(row.getAttribute('aria-label')).toBe('Chest: 8 sets')
    expect(row.getAttribute('data-muscle')).toBe('chest')
    expect($(row, '.sbar-band').style.insetInlineStart).toBe('50%')
    expect($(row, '.sbar-band').style.width).toBe('50%')
    expect($(row, '.sbar-t').getAttribute('aria-hidden')).toBe('true')
    expect($(row, '.sbar-n').textContent).toBe('Chest')
    expect($(row, '.sbar-v').textContent).toBe('8 / 10–20')
    expect($(host, '.sbar-f').style.width).toBe('40%')
    expect($(host, '.sbar-tick').style.insetInlineStart).toBe('calc(60% - 1px)')
  })

  it('clamps the fill, draws no band or tick unless asked, and follows a new fill', () => {
    const [fill, setFill] = createSignal(1.7)
    draw(() => <BarRow label="Forearms" value="2" fill={fill()} />)
    expect($(host, '.sbar-f').style.width).toBe('100%')
    expect(host.querySelector('.sbar-band')).toBeNull()
    expect(host.querySelector('.sbar-tick')).toBeNull()
    interact(() => setFill(0.25))
    expect($(host, '.sbar-f').style.width).toBe('25%')
  })

  it('is a button, by keyboard too, when it opens something', () => {
    const open = vi.fn()
    draw(() => <BarRow label="Bench" value="8 min" fill={1} onClick={open} />)
    const row = $(host, '.sbar-row')
    expect(row.getAttribute('role')).toBe('button')
    expect(row.tabIndex).toBe(0)
    expect(row.classList.contains('tap')).toBe(true)
    interact(() => row.click())
    interact(() => row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(open).toHaveBeenCalledTimes(2)
  })
})

describe('StackBar and ChartLegend (Solid)', () => {
  it('draws the parts with a share and says every part in words', () => {
    draw(() => <StackBar parts={parts} ariaLabel="Where the sets land" fmtValue={fmtValue} />)
    const segs = $$(host, '.sstack-bar > span')
    expect(segs).toHaveLength(2)
    expect(segs[0]!.style.flexGrow).toBe('0.75')
    expect(segs[1]!.style.opacity).toBe('0.72')
    const key = $$(host, '.sstack-legend li')
    expect(key[2]!.classList.contains('muted')).toBe(true)
    expect($(key[1]!, '.slegend-m').style.opacity).toBe('0.72')
    expect($(host, '.sstack-bar').getAttribute('aria-label')).toBe(
      'Where the sets land: RIR 0 3 · 75%, RIR 1 1 · 25%, RIR 4+ –',
    )
    expect($$(host, '.sstack-legend li').map((li) => li.textContent)).toEqual([
      'RIR 03 · 75%',
      'RIR 11 · 25%',
      'RIR 4+–',
    ])
  })

  it('draws each swatch as its mark', () => {
    const items = [
      { key: 'r', mark: 'band', label: 'Target range' },
      { key: 'p', mark: 'tick', label: 'Planned' },
      { key: '1', mark: 'dot', color: 'var(--blue)', label: 'Set 1' },
    ]
    draw(() => <ChartLegend items={items} />)
    const marks = $$(host, '.slegend-m')
    expect(marks.map((m) => m.className)).toEqual(['slegend-m band', 'slegend-m tick', 'slegend-m dot'])
    expect(marks.every((m) => m.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect(marks[2]!.style.getPropertyValue('--m')).toBe('var(--blue)')
  })
})
