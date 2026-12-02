import { happyDOMControls } from '../browser.test-util.ts'
// @vitest-environment happy-dom
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Media, { type MediaProps } from './Media.tsx'
import { $ } from '../test-dom.test-util.ts'
import type { AppState } from '../lib/domain-types.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

const mocks = vi.hoisted(() => {
  const state = {
    S: { gifSize: 'full' } as AppState,
    snapshot: () => ({
      S: state.S,
      update: (mut: (arg0: AppState) => void) => {
        const next = structuredClone(state.S)
        mut(next)
        state.S = next
      },
    }),
  }

  return state
})
vi.mock('../store/useStore.ts', () => {
  const useStore = (selector: (state: ReturnType<typeof mocks.snapshot>) => unknown) => selector(mocks.snapshot())
  useStore.getState = mocks.snapshot
  return { useStore }
})

const EX = { id: 'bench', n: 'bench press', bp: 'chest', eq: 'barbell', gif: 'bench.gif', img: 'bench.jpg' }

let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  happyDOMControls().settings.disableIframePageLoading = true
  mocks.S = { gifSize: 'full' }
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const mount = (props: Partial<MediaProps>) => interact(() => root.render(<Media ex={EX} {...props} />))

describe('Media gifSize', () => {
  it('renders the full animation by default and toggles to mini in the workout', () => {
    mount({ minimizable: true })
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeFalsy()
    interact(() => {
      $(host, '.giftoggle').click()
    })
    expect(mocks.S.gifSize).toBe('mini')
    mount({ minimizable: true })
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeTruthy()
  })

  it("renders nothing at all in the workout when gifSize is 'off'", () => {
    mocks.S = { gifSize: 'off' }
    mount({ minimizable: true })
    expect(host.querySelector<HTMLElement>('.exmedia')).toBeFalsy()
    expect(host.querySelector('img')).toBeFalsy()
    expect(host.innerHTML).toBe('')
  })

  it("'off' only applies to the workout — the detail sheet (not minimizable) still shows media", () => {
    mocks.S = { gifSize: 'off' }
    mount({})
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
  })

  it('treats a legacy/unknown value as full', () => {
    mocks.S = { gifSize: 'huge' } as unknown as AppState
    mount({ minimizable: true })
    expect(host.querySelector<HTMLImageElement>('.exmedia img')).toBeTruthy()
    expect(host.querySelector<HTMLElement>('.exmedia.mini')).toBeFalsy()
  })
})
