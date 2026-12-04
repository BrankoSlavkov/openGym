import { requiredTestValue } from '../test-required.ts'
import { describe, expect, it, vi } from 'vite-plus/test'
import { tappable } from './tappable.ts'

const keyEvent = (key: string, target: {}) => {
  const ev = { key, target, currentTarget: target, preventDefault: vi.fn() }
  return ev as unknown as KeyboardEvent & typeof ev
}

describe('tappable', () => {
  it('turns a plain onClick into a keyboard-reachable button', () => {
    const onClick = vi.fn()
    const p = tappable(onClick)
    expect(p.role).toBe('button')
    expect(p.tabindex).toBe(0)
    expect(p.onClick).toBe(onClick)
    const el = {}
    requiredTestValue(p.onKeyDown)(keyEvent('Enter', el))
    expect(onClick).toHaveBeenCalledTimes(1)
    const space = keyEvent(' ', el)
    requiredTestValue(p.onKeyDown)(space)
    expect(onClick).toHaveBeenCalledTimes(2)
    expect(space.preventDefault).toHaveBeenCalled() // Space must not scroll the page
  })

  it('ignores other keys and keys from nested controls', () => {
    const onClick = vi.fn()
    const p = tappable(onClick)
    const el = {}
    requiredTestValue(p.onKeyDown)(keyEvent('a', el))
    requiredTestValue(p.onKeyDown)(keyEvent('Escape', el))
    expect(onClick).not.toHaveBeenCalled()
    const nested = keyEvent('Enter', {})
    nested.currentTarget = el as EventTarget
    requiredTestValue(p.onKeyDown)(nested)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('gives an inert row nothing to react to', () => {
    expect(tappable(undefined)).toEqual({})
  })
})
