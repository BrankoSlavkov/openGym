/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { flush } from 'solid-js'
import { render } from '@solidjs/web'
import { SmokeCounter } from './smoke.solid.tsx'

let dispose: (() => void) | undefined
afterEach(() => {
  dispose?.()
  document.body.innerHTML = ''
})

describe('Solid 2 beside React (S1)', () => {
  it('renders, updates on a click and styles with StyleX', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    dispose = render(() => <SmokeCounter label="Add" items={['a', 'b']} />, host)
    flush()
    const button = host.querySelector('button')!
    expect(button.textContent).toBe('Add 0')
    expect(host.querySelectorAll('li')).toHaveLength(2)
    expect(host.querySelector('[data-testid="smoke"]')!.className).toMatch(/^smoke \S+/)
    button.click()
    button.click()
    flush()
    expect(button.textContent).toBe('Add 2')
    expect(host.querySelector('[data-testid="doubled"]')!.textContent).toBe('4')
    expect(host.querySelector('[data-testid="doubled"]')!.className).not.toBe('')
  })
})
