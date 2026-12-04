/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// happy-dom-fixes.ts: a number child starting at 0 updates like it does in a browser.
import { it, expect } from 'vite-plus/test'
import { flush, createSignal } from 'solid-js'
import { render } from '@solidjs/web'
it.each([
  ['plain', (n: () => number) => <span>{n()}</span>],
  ['static class', (n: () => number) => <span class="a">{n()}</span>],
  ['reactive class', (n: () => number) => <span class={n() > 1 ? 'b' : 'a'}>{n()}</span>],
  ['spread static', (n: () => number) => <span {...{ class: 'a' }}>{n()}</span>],
  ['spread reactive', (n: () => number) => <span {...(n() > 1 ? { class: 'b' } : { class: 'a' })}>{n()}</span>],
])('%s', (_, view) => {
  const [n, setN] = createSignal(0)
  const host = document.createElement('div')
  const d = render(() => view(n), host)
  flush()
  setN(2)
  flush()
  expect(host.textContent).toBe('2')
  d()
})
