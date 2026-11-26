/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// #930: the Start tab (Solid). A tap starts today, a long press opens the picker, and Settings →
// "Let me pick" makes every tap ask.
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { todayISO } from '../lib/format.ts'
import { requiredTestValue } from '../test-required.ts'
import TabBar, { START_HOLD_MS } from './TabBar.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { memoryLocation } from './tabbar.solid.test-util.ts'

let host: HTMLElementTagNameMap['div'], root: TestRoot
const wd = new Date(todayISO() + 'T12:00:00').getDay()
beforeEach(() => {
  const S = structuredClone(DEF)
  S.routines = [
    { id: 'push', name: 'Push', ex: [{ id: '0025', sets: 3, reps: 8, weight: 60 }] },
    { id: 'pull', name: 'Pull', ex: [{ id: '0027', sets: 3, reps: 10 }] },
  ]
  S.week = { [wd]: ['push'], [(wd + 1) % 7]: ['pull'] }
  S.weighIn = false
  useStore.setState({ S, user: { id: '1', name: 'x' } })
  memoryLocation(['/home'])
  host = document.createElement('div')
  document.body.append(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

it('the Start tab: a tap starts today, a long press opens the picker, "Let me pick" asks every time', () => {
  vi.useFakeTimers()
  try {
    const onStart = vi.fn(),
      onPick = vi.fn()
    const btn = () => host.querySelector<HTMLElement>('[data-tour="start"]')
    interact(() => root.render(() => <TabBar onStart={onStart} onPick={onPick} />))
    interact(() => requiredTestValue(btn()).click())
    expect(onStart).toHaveBeenCalledWith(['push'])
    interact(() => requiredTestValue(btn()).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })))
    interact(() => vi.advanceTimersByTime(START_HOLD_MS + 10))
    expect(onPick).toHaveBeenCalledTimes(1)
    interact(() => requiredTestValue(btn()).dispatchEvent(new PointerEvent('pointerup', { bubbles: true })))
    interact(() => requiredTestValue(btn()).click()) // the release of the hold starts nothing
    expect(onStart).toHaveBeenCalledTimes(1)
    interact(() =>
      useStore.getState().update((s) => {
        s.startPick = 'ask'
      }),
    )
    interact(() => requiredTestValue(btn()).click())
    expect(onPick).toHaveBeenCalledTimes(2)
    expect(onStart).toHaveBeenCalledTimes(1)
  } finally {
    vi.useRealTimers()
  }
})
