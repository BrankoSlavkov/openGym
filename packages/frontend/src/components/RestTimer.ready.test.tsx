import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import RestTimer from './RestTimer.tsx'
import { useUI } from '../store/useUI.ts'
import { useStore, type ProfileState } from '../store/useStore.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


vi.mock('../lib/sound.ts', () => ({ beep: vi.fn(), chime: vi.fn(), vibrate: vi.fn(), alertBuzz: vi.fn() }))

let host: HTMLElementTagNameMap['div'], root: TestRoot, originalS: ProfileState|undefined

beforeEach(() => {
  vi.useFakeTimers()
  originalS = useStore.getState().S
  useStore.setState({ S: { ...originalS, sound: false, timedSetOvertime: true } })
  useUI.setState({ timer: null, work: null, timerFlashId: 0 })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})

afterEach(() => {
  void interact(() => root.render(null))
  useUI.getState().stopRest()
  useUI.getState().stopWork()
  useStore.setState({ S: originalS })
  host.remove()
  vi.useRealTimers()
})

const mount = () => interact(() => root.render(<RestTimer />))

describe('RestTimer Ready and overtime display', () => {
  it('keeps Ready and its Dismiss action across a remount', () => {
    interact(() => useUI.getState().startRest(1, 4))
    void interact(() => vi.advanceTimersByTime(1000))
    void mount()

    expect($(host, '#timer .t').textContent).toBe('Ready')
    expect($(host, '#timer .t').getAttribute('role')).toBe('status')
    expect($(host, '#timer .skip .on').textContent).toBe('Dismiss')
    expect(requiredTestValue(useUI.getState().timer).forIdx).toBe(4)

    void interact(() => root.render(null))
    expect(host.querySelector<HTMLElement>('#timer')).toBeNull()
    void mount()
    expect($(host, '#timer .t').textContent).toBe('Ready')
    void interact(() => $(host, '#timer .skip').click())
    expect(useUI.getState().timer).toBeNull()
  })

  it('shows a plus clock and an empty bar during opted-in overtime', () => {
    interact(() => useUI.getState().startWork(2, 'Hold', vi.fn()))
    void mount()
    void interact(() => vi.advanceTimersByTime(5000))

    expect($(host, '#timer .t').textContent).toBe('+0:03')
    expect($(host, '#timer .bar i').style.transform).toBe('scaleX(0)')
  })
})

// Pause sits between +15 and Skip (#193): it holds the rest where it is and says so, and the
// same button carries on from there. A rest that is over has nothing left to hold.
describe('RestTimer pause and resume', () => {
  const pause = () => host.querySelector<HTMLElement>('#timer .pause')

  it('pauses the countdown, shows it held, and resumes from the same second', () => {
    interact(() => useUI.getState().startRest(90, 0))
    void mount()
    void interact(() => vi.advanceTimersByTime(10000))
    expect($(host, '#timer .t').textContent).toBe('1:20')
    expect(requiredTestValue(pause()).getAttribute('aria-label')).toBe('Pause')

    void interact(() => requiredTestValue(pause()).click())
    expect($(host, '#timer').classList.contains('paused')).toBe(true)
    expect(requiredTestValue(pause()).getAttribute('aria-label')).toBe('Resume')
    expect(requiredTestValue(pause()).getAttribute('aria-pressed')).toBe('true')
    void interact(() => vi.advanceTimersByTime(60000))
    expect($(host, '#timer .t').textContent).toBe('1:20')

    void interact(() => requiredTestValue(pause()).click())
    expect($(host, '#timer').classList.contains('paused')).toBe(false)
    void interact(() => vi.advanceTimersByTime(20000))
    expect($(host, '#timer .t').textContent).toBe('1:00')
  })

  it('offers no pause once the rest is Ready, and none on the timed hold', () => {
    interact(() => useUI.getState().startRest(1))
    void mount()
    void interact(() => vi.advanceTimersByTime(1000))
    expect($(host, '#timer .t').textContent).toBe('Ready')
    expect(pause()).toBeNull()

    interact(() => useUI.getState().startWork(30, 'Hold', vi.fn()))
    expect(host.querySelector<HTMLElement>('#timer.working')).not.toBeNull()
    expect(pause()).toBeNull()
  })
})

describe('RestTimer switch-sides pause', () => {
  it('names the pause, counts it down, and goes without a Ready or a toast', () => {
    useUI.setState({ toastMsg: '' })
    interact(() => useUI.getState().startRest(10, 0, { kind: 'switch' }))
    void mount()
    expect(host.querySelector<HTMLElement>('#timer.switch .lbl')?.textContent).toBe('Switch sides')
    expect($(host, '#timer .t').textContent).toBe('0:10')
    void interact(() => vi.advanceTimersByTime(10_000))
    expect(useUI.getState().timer).toBeNull()
    expect(useUI.getState().toastMsg).toBe('')
    expect(host.querySelector<HTMLElement>('#timer')).toBeNull()
  })
})
