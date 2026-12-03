/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// Tempo (#572) in Solid (migration-plan.md, E1; the same cases as Tempo.test.tsx): the picker saves a
// clean tempo, and the guide walks a set through it with a tone queued for every phase and a buzz at
// each one. Plus the tag that opens the guide, and both sheets opened from the lazy chunk.
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

const mocks = vi.hoisted(() => ({
  tones: [] as import('../../lib/sound.ts').QueuedTone[],
  buzz: [] as Parameters<typeof import('../../lib/sound.ts').vibrate>[0][],
  silenced: 0,
}))
vi.mock('../../lib/sound.ts', async (orig) => ({
  ...(await orig<object>()),
  unlock: () => {},
  vibrate: (p: Parameters<typeof import('../../lib/sound.ts').vibrate>[0]) => mocks.buzz.push(p),
  queueTones: (on: boolean, notes: Parameters<typeof import('../../lib/sound.ts').queueTones>[1]) => {
    if (on) mocks.tones.push(...(notes || []))
    return () => {
      mocks.silenced++
    }
  },
}))

import { DEF, useStore } from '../../store/useStore.ts'
import { useUI } from '../../store/useUI.ts'
import { requiredTestValue } from '../../test-required.ts'
import { $ } from '../../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'
import { buttonIn, mountTopSheet, unmountAll } from '../sheets/top-sheet.test-util.ts'
import { loadSolidSheets, tempoGuideSheet, tempoSheet } from '../sheets/solid-sheets-lazy.ts'
import TempoTag from '../TempoTag.solid.tsx'
import { TempoEditor } from './TempoEditor.solid.tsx'
import { TempoGuide } from './TempoGuide.solid.tsx'

beforeAll(() => loadSolidSheets())

const mounted: TestRoot[] = []
let host: HTMLDivElement
const mount = (view: () => import('@solidjs/web').JSX.Element) => {
  host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
}
const button = (text: string) => requiredTestValue(buttonIn(host, text))
const tick = (ms: number) =>
  interact(() => {
    vi.advanceTimersByTime(ms)
  })

beforeEach(() => {
  vi.useFakeTimers()
  useStore.setState({ S: structuredClone(DEF) })
  useUI.setState({ sheets: [] })
  mocks.tones = []
  mocks.buzz = []
  mocks.silenced = 0
})
afterEach(() => {
  unmountAll(mounted)
  vi.useRealTimers()
})

describe('the tempo picker', () => {
  it('saves a preset in the dashed form', () => {
    const onDone = vi.fn()
    mount(() => <TempoEditor value={null} onDone={onDone} close={() => {}} />)
    interact(() => button('2-0-1-0').click())
    expect($(host, '.tempo-big').textContent).toBe('2-0-1-0')
    expect(button('2-0-1-0').getAttribute('aria-pressed')).toBe('true')
    interact(() => button('Save').click())
    expect(onDone).toHaveBeenCalledWith('2-0-1-0')
  })
  it('an explosive lift is an X, and an existing tempo can be taken away', () => {
    const onDone = vi.fn()
    mount(() => <TempoEditor value="3-1-1-0" onDone={onDone} close={() => {}} />)
    interact(() => $(host, '[role="switch"]').click())
    expect($(host, '.tempo-big').textContent).toBe('3-1-X-0')
    interact(() => button('No tempo').click())
    expect(onDone).toHaveBeenCalledWith(null)
  })
  it('from the lazy chunk: Save closes the sheet and hands the tempo on', () => {
    const onDone = vi.fn()
    tempoSheet({ title: 'Tempo for this set', value: '3-0-1-0', clearLabel: 'Like the exercise (2-0-1-0)', onDone })
    host = mountTopSheet(mounted)
    expect($(host, 'h3').textContent).toBe('Tempo for this set')
    expect(buttonIn(host, 'Like the exercise (2-0-1-0)')).toBeTruthy()
    interact(() => button('Save').click())
    expect(onDone).toHaveBeenCalledWith('3-0-1-0')
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})

describe('the tempo guide', () => {
  it('queues a tone per phase after the count-in, buzzes each phase, and offers the tick', () => {
    const onTick = vi.fn()
    mount(() => <TempoGuide tempo="3-0-1-0" reps={2} close={() => {}} onTick={onTick} />)
    expect(host.textContent).toContain('8 s under tension')
    interact(() => button('Start').click())
    // 3 count-in ticks, 4 phases, 1 finish
    expect(mocks.tones.length).toBe(8)
    expect(mocks.tones.slice(3).map((n) => n[2])).toEqual([3, 6, 7, 10, 11])
    expect($(host, '.tempo-count').textContent).toBe('3')
    tick(3200)
    expect($(host, '.tempo-phase').textContent).toBe('Lower')
    expect($(host, '.tempo-stage').classList.contains('ph-down')).toBe(true)
    tick(3000)
    expect($(host, '.tempo-phase').textContent).toBe('Lift')
    tick(5000)
    expect($(host, '.tempo-phase').textContent).toBe('Done')
    expect(mocks.buzz.length).toBe(4)
    interact(() => button('Tick the set').click())
    expect(onTick).toHaveBeenCalled()
  })
  it('Stop calls the queued tones off; the switches keep it quiet', () => {
    useStore.setState((s) => ({ S: { ...s.S, tempoSound: false, tempoVibrate: false } }))
    mount(() => <TempoGuide tempo="3-1-1-0" reps={3} close={() => {}} />)
    interact(() => button('Start').click())
    expect(mocks.tones).toEqual([])
    tick(8000)
    expect(mocks.buzz).toEqual([])
    const before = mocks.silenced
    interact(() => button('Stop').click())
    expect(mocks.silenced).toBeGreaterThan(before)
  })
  it('the switches write the profile and wait while the guide runs', () => {
    mount(() => <TempoGuide tempo="3-1-1-0" reps={3} close={() => {}} />)
    const tone = $<HTMLButtonElement>(host, '[aria-label="A tone for each phase"]')
    interact(() => tone.click())
    expect(useStore.getState().S.tempoSound).toBe(false)
    interact(() => button('Start').click())
    expect(tone.disabled).toBe(true)
    interact(() => button('Stop').click())
    expect(tone.disabled).toBe(false)
  })
  it('closing the guide silences it, and the sheet ticks through its opener', () => {
    const onTick = vi.fn()
    tempoGuideSheet({ tempo: '1-0-1-0', reps: 1, name: 'Squat', onTick })
    host = mountTopSheet(mounted)
    expect(host.textContent).toContain('Squat')
    interact(() => button('Start').click())
    tick(6000)
    interact(() => button('Tick the set').click())
    expect(onTick).toHaveBeenCalledOnce()
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})

describe('the tempo tag', () => {
  it('says the tempo, opens the guide, and is not there without one', () => {
    const open = vi.fn()
    mount(() => <TempoTag tempo="3-1-1-0" onClick={open} />)
    const tag = $<HTMLButtonElement>(host, 'button.tempo-tag')
    expect(tag.textContent).toBe('Tempo 3-1-1-0')
    expect(tag.getAttribute('aria-label')).toBe('Tempo 3-1-1-0, start the guide')
    interact(() => tag.click())
    expect(open).toHaveBeenCalledOnce()
    mount(() => <TempoTag tempo={null} onClick={open} />)
    expect(host.innerHTML).toBe('')
  })
})
