/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import Button from './Button.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot | undefined
afterEach(() => {
  interact(() => root?.unmount())
  document.body.innerHTML = ''
})

describe('Button (Solid)', () => {
  it("has the React Button's classes and icon slots, and clicks", () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const onClick = vi.fn()
    root = mountRoot(host)
    interact(() =>
      root!.render(() => (
        <Button variant="primary" size="sm" icon="reset" trailingIcon="chevronRight" class="wide" onClick={onClick}>
          Reload
        </Button>
      )),
    )
    const b = host.querySelector('button')!
    expect(b.className).toBe('btn primary sm wide')
    expect([...b.querySelectorAll('svg')].map((s) => s.getAttribute('data-icon'))).toEqual(['reset', 'chevronRight'])
    expect(b.querySelector('span')!.textContent).toBe('Reload')
    interact(() => b.click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('is a plain button by default', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    root = mountRoot(host)
    interact(() => root!.render(() => <Button aria-label="Close" />))
    expect(host.querySelector('button')!.className).toBe('btn plain')
    expect(host.querySelector('span')).toBeNull()
  })
})
