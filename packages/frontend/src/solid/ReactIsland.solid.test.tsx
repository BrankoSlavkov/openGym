/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import { ReactIsland } from './ReactIsland.solid.tsx'
import { Counter } from './react-island-fixture.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let root: TestRoot | undefined
afterEach(() => {
  interact(() => root?.unmount())
  document.body.innerHTML = ''
})

describe('ReactIsland', () => {
  it('draws a React component inside Solid, keeps its state, and follows new props', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const [label, setLabel] = createSignal('Add')
    root = mountRoot(host)
    interact(() => root!.render(() => <ReactIsland component={Counter} props={{ label: label() }} />))
    const button = () => host.querySelector('button')!
    expect(button().textContent).toBe('Add 0')
    interact(() => button().click())
    expect(button().textContent).toBe('Add 1')
    interact(() => setLabel('Plus'))
    expect(button().textContent).toBe('Plus 1')
  })

  it('takes the React tree down with the island', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const [shown, setShown] = createSignal(true)
    root = mountRoot(host)
    interact(() => root!.render(() => <>{shown() && <ReactIsland component={Counter} props={{ label: 'X' }} />}</>))
    expect(host.querySelector('button')).not.toBeNull()
    interact(() => setShown(false))
    expect(host.querySelector('button')).toBeNull()
  })
})
