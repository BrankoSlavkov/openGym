import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vite-plus/test'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


// A still that will not load (offline and never cached, a lapsed session on a gated instance)
// gets the neutral tile an exercise without media has, not the browser's broken-image glyph (#281).
vi.mock('../store/useStore.ts', () => ({ useStore: () => null }))
const { Thumb } = await import('./Media.tsx')

const mounted: { root: TestRoot; host: HTMLDivElement }[] = []
function mount(el: React.ReactNode) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push({ root, host })
  interact(() => root.render(el))
  return { host, root }
}
afterEach(() => {
  interact(() => {
    mounted.splice(0).forEach(({ root, host }) => {
      root.unmount()
      host.remove()
    })
  })
})

describe('Thumb', () => {
  it('shows the still, and the neutral tile once it fails to load', () => {
    const { host } = mount(<Thumb ex={{ id: 'a', img: 'a.jpg' }} />)
    const img = host.querySelector<HTMLImageElement>('img.thumb')
    expect(requiredTestValue(img).getAttribute('src')).toMatch(/a\.jpg$/)
    interact(() => {
      requiredTestValue(img).dispatchEvent(new Event('error'))
    })
    expect(host.querySelector('img')).toBeNull()
    expect(host.querySelector<HTMLElement>('.thumb.thumb-x')).toBeTruthy()
  })

  it('another exercise in the same place tries its own still', () => {
    const { host, root } = mount(<Thumb ex={{ id: 'a', img: 'a.jpg' }} />)
    interact(() => {
      $<HTMLImageElement>(host, 'img').dispatchEvent(new Event('error'))
    })
    interact(() => root.render(<Thumb ex={{ id: 'b', img: 'b.jpg' }} />))
    expect($<HTMLImageElement>(host, 'img.thumb').getAttribute('src')).toMatch(/b\.jpg$/)
  })

  it('an exercise without media has the tile from the start', () => {
    const { host } = mount(<Thumb ex={{ id: 'c' }} />)
    expect(host.querySelector<HTMLElement>('.thumb-x')).toBeTruthy()
  })
})
