/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The tab bar (Solid). It is fixed on screen and its store slice changes on every write, once a
// second for the whole of a rest: its buttons must stay the same DOM nodes through that.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import TabBar from './TabBar.solid.tsx'
import { DEF, useStore, type StoreUser } from '../store/useStore.ts'
import { requiredTestValue } from '../test-required.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { memoryLocation } from './tabbar.solid.test-util.ts'

let host: HTMLElementTagNameMap['div'],
  root: TestRoot,
  originalS: import('../store/useStore.ts').ProfileState,
  originalUser: StoreUser | null

beforeEach(() => {
  const store = useStore.getState()
  originalS = store.S
  originalUser = store.user
  useStore.setState({ S: JSON.parse(JSON.stringify(DEF)), user: { id: '1', name: 'test' } })
  memoryLocation(['/home'])
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  useStore.setState({ S: originalS, user: originalUser })
})

const draw = () => interact(() => root.render(() => <TabBar onStart={() => {}} />))
const tabs = () => [...host.querySelectorAll<HTMLButtonElement>('#tabbar button')]

describe('the tab bar across a store write', () => {
  it('keeps the very same buttons instead of rebuilding them every tick', () => {
    draw()
    const before = tabs()
    expect(before).toHaveLength(5)
    // What a rest does once a second: S is replaced, so everything reading it hears of it.
    interact(() => {
      useStore.getState().update((s) => {
        s.restSec = 91
      }, false)
    })
    const after = tabs()
    expect(after).toHaveLength(before.length)
    after.forEach((el, i) => expect(el).toBe(before[i]))
  })

  it('still lights the tab for the route it is on, and follows a change of state', () => {
    draw()
    expect(tabs()[0].className).toBe('on')
    expect(tabs()[1].className).toBe('')
    expect(tabs()[2].className).toBe('start')
    interact(() => {
      useStore.getState().update((s) => {
        s.active = { id: 'a', entries: [], cur: 0 }
      }, false)
    })
    expect(tabs()[2].className).toBe('start rec')
    expect(tabs()[0].className).toBe('on')
  })

  it('is not there signed out', () => {
    useStore.setState({ user: null })
    draw()
    expect(host.querySelector('#tabbar')).toBeNull()
  })
})

// Settings → "Show connection status" off (#369, #330): a stuck sync shows as a dot on Home, the
// tab Settings opens from, and the tab's name says it.
describe('the connection dot on Home', () => {
  const home = () => tabs()[0]
  it('is there for a sync problem only while the banner is switched off', () => {
    const original = useStore.getState().sync
    try {
      useStore.setState({
        sync: {
          ...useStore.getState().sync,
          status: 'error',
          lastError: { status: 502, code: 'server' },
          pending: true,
        },
      })
      draw()
      expect(home().querySelector('.tab-dot')).toBeNull()
      interact(() => {
        useStore.getState().update((s) => {
          s.connStatus = false
        }, false)
      })
      expect(home().querySelector('.tab-dot')).not.toBeNull()
      expect(home().getAttribute('aria-label')).toBe('Home, Connection problem')
      interact(() => {
        useStore.setState({ sync: { ...useStore.getState().sync, status: 'ok', lastError: null, pending: false } })
      })
      expect(home().querySelector('.tab-dot')).toBeNull()
      expect(home().getAttribute('aria-label')).toBeNull()
    } finally {
      useStore.setState({ sync: original })
    }
  })
})

// v1.3.11 icon sweep: one icon per concept. Every tab carries its name under the icon, Start is a
// play button whether or not a session runs, and Exercises is the dumbbell (no more generic list).
describe('the tab icons and labels', () => {
  const icon = (el: HTMLElement) => el.querySelector('svg')?.getAttribute('data-icon')
  const label = (el: ParentNode) => $(el, 'span:last-child').textContent
  it('labels every tab and uses one icon per concept', () => {
    draw()
    expect(tabs().map(icon)).toEqual(['house', 'calendar', 'play', 'chart', 'dumbbell'])
    expect(tabs().map(label)).toEqual(['Home', 'Plan', 'Start', 'Stats', 'Exercises'])
    interact(() => {
      useStore.getState().update((s) => {
        s.active = { id: 'a', entries: [], cur: 0 }
      }, false)
    })
    expect(icon(tabs()[2])).toBe('play')
    expect(label(tabs()[2])).toBe('Resume')
  })

  it('shows a minimized session’s running time, still named Resume', () => {
    vi.useFakeTimers()
    try {
      vi.setSystemTime(new Date(2026, 9, 5, 18, 0, 0))
      interact(() => {
        useStore.getState().update((s) => {
          s.active = { id: 'a', entries: [], cur: 0, start: Date.now() - 754_000 }
        }, false)
      })
      draw()
      const start = tabs()[2]
      expect(label(start)).toBe('12:34')
      expect(start.getAttribute('aria-label')).toBe('Resume')
      interact(() => {
        vi.advanceTimersByTime(2000)
      })
      expect(label(start)).toBe('12:36')
      expect(tabs()[2]).toBe(start) // the same button, only its text ticks
      // a past workout being edited has no clock running
      interact(() => {
        useStore.getState().update((s) => {
          requiredTestValue(s.active).editingWorkoutId = 'w1'
        }, false)
      })
      expect(label(tabs()[2])).toBe('Edit workout')
    } finally {
      vi.useRealTimers()
    }
  })
})

// A screen without a tab of its own keeps the tab it was opened from lit. Check-in, Progress photos
// and Body measurements lit none: Measurements moved under Stats (75a3b750) and the bar never heard.
describe('the tab a screen without its own lights', () => {
  const lit = () =>
    tabs()
      .filter((b) => b.classList.contains('on'))
      .map((b) => b.textContent)
  it.each([
    ['/history', 'Stats'],
    ['/structural-balance', 'Stats'],
    ['/progress-photos', 'Stats'],
    ['/measurements', 'Stats'],
    ['/settings', 'Home'],
    ['/settings/units', 'Home'],
    ['/muscles', 'Exercises'],
  ])('%s lights %s', (pathname, tab) => {
    memoryLocation([pathname])
    draw()
    expect(lit()).toEqual([tab])
  })

  it('Muscles opened from Stats lights Stats, the way its back button goes', () => {
    memoryLocation(['/muscles'], { from: '/stats' })
    draw()
    expect(lit()).toEqual(['Stats'])
  })

  it('follows the location as it moves', () => {
    const loc = memoryLocation(['/home'])
    draw()
    interact(() => loc.navigate('/history'))
    expect(lit()).toEqual(['Stats'])
  })
})
