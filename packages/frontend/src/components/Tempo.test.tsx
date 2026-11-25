import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// Tempo (#572): the picker saves a clean tempo, and the guide walks a set through it with a tone
// queued for every phase and a buzz at each one.
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


const mocks = vi.hoisted(() => ({ S: {} as import('../lib/domain-types.ts').AppState, tones: [] as import('../lib/sound.ts').QueuedTone[], buzz: [] as Parameters<typeof import('../lib/sound.ts').vibrate>[0][], silenced: 0 }))
vi.mock('../store/useStore.ts', () => {
  const snap = () => ({
    S: mocks.S,
    update: (fn: (arg0: import('../lib/domain-types.ts').AppState) => void) => {
      fn(mocks.S)
    },
  })
  const useStore = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useStore.getState = snap
  return { useStore }
})
vi.mock('../store/useUI.ts', () => {
  const snap = () => ({ openSheet: vi.fn() })
  const useUI = (selector?: (state: ReturnType<typeof snap>) => unknown) => (selector ? selector(snap()) : snap())
  useUI.getState = snap
  return { useUI }
})
vi.mock('../lib/sound.ts', () => ({
  unlock: () => {},
  vibrate: (p: Parameters<typeof import('../lib/sound.ts').vibrate>[0]) => mocks.buzz.push(p),
  queueTones: (on: boolean, notes: Parameters<typeof import('../lib/sound.ts').queueTones>[1]) => {
    if (on) mocks.tones.push(...(notes || []))
    return () => {
      mocks.silenced++
    }
  },
}))

const { TempoEditor, TempoGuide } = await import('./Tempo.tsx')

let root: TestRoot, host: HTMLElementTagNameMap['div']
const mount = (el: React.JSX.Element) => interact(() => root.render(el))
const button = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === text)

beforeEach(() => {
  vi.useFakeTimers()
  mocks.S = {}
  mocks.tones = []
  mocks.buzz = []
  mocks.silenced = 0
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

describe('the tempo picker', () => {
  it('saves a preset in the dashed form', () => {
    const onDone = vi.fn()
    void mount(<TempoEditor value={null} onDone={onDone} close={() => {}} />)
    void interact(() => requiredTestValue(button('2-0-1-0')).click())
    expect($(host, '.tempo-big').textContent).toBe('2-0-1-0')
    void interact(() => requiredTestValue(button('Save')).click())
    expect(onDone).toHaveBeenCalledWith('2-0-1-0')
  })
  it('an explosive lift is an X, and an existing tempo can be taken away', () => {
    const onDone = vi.fn()
    void mount(<TempoEditor value="3-1-1-0" onDone={onDone} close={() => {}} />)
    void interact(() => $(host, '[role="switch"]').click())
    expect($(host, '.tempo-big').textContent).toBe('3-1-X-0')
    void interact(() => requiredTestValue(button('No tempo')).click())
    expect(onDone).toHaveBeenCalledWith(null)
  })
})

describe('the tempo guide', () => {
  it('queues a tone per phase after the count-in, buzzes each phase, and offers the tick', () => {
    const onTick = vi.fn()
    void mount(<TempoGuide tempo="3-0-1-0" reps={2} close={() => {}} onTick={onTick} />)
    expect(host.textContent).toContain('8 s under tension')
    void interact(() => requiredTestValue(button('Start')).click())
    // 3 count-in ticks, 4 phases, 1 finish
    expect(mocks.tones.length).toBe(8)
    expect(mocks.tones.slice(3).map((n) => n[2])).toEqual([3, 6, 7, 10, 11])
    interact(() => {
      vi.advanceTimersByTime(3200)
    })
    expect($(host, '.tempo-phase').textContent).toBe('Lower')
    interact(() => {
      vi.advanceTimersByTime(3000)
    })
    expect($(host, '.tempo-phase').textContent).toBe('Lift')
    interact(() => {
      vi.advanceTimersByTime(5000)
    })
    expect($(host, '.tempo-phase').textContent).toBe('Done')
    expect(mocks.buzz.length).toBe(4)
    void interact(() => requiredTestValue(button('Tick the set')).click())
    expect(onTick).toHaveBeenCalled()
  })
  it('Stop calls the queued tones off; the switches keep it quiet', () => {
    mocks.S = { tempoSound: false, tempoVibrate: false }
    void mount(<TempoGuide tempo="3-1-1-0" reps={3} close={() => {}} />)
    void interact(() => requiredTestValue(button('Start')).click())
    expect(mocks.tones).toEqual([])
    interact(() => {
      vi.advanceTimersByTime(8000)
    })
    expect(mocks.buzz).toEqual([])
    const before = mocks.silenced
    void interact(() => requiredTestValue(button('Stop')).click())
    expect(mocks.silenced).toBeGreaterThan(before)
  })
})
