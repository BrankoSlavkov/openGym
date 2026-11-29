// @vitest-environment happy-dom
// The React Settings draws the Solid pages (Modules, Connections, API tokens) through a SolidIsland
// (migration-plan.md, C5): the page loads, and a Settings re-render keeps it rather than drawing it
// afresh (a switch flipped redraws Settings).
import React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { DEF, useStore } from '../store/useStore.ts'
import { SolidIsland } from '../shell/SolidIsland.tsx'
import { SOLID_SETTINGS_PAGES } from './settings-solid-pages.solid.tsx'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

vi.mock('../lib/api.ts', () => ({ api: vi.fn(async () => ({})), appBase: () => '/', remoteAuth: () => null }))
// A page that throws, for the last case.
vi.mock('./ApiTokens.solid.tsx', () => ({
  default: () => {
    throw new Error('boom')
  },
}))

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  useStore.setState({ S: structuredClone(DEF), user: null, config: null })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

function SettingsLike({ n }: { n: number }) {
  return (
    <div data-n={n}>
      <SolidIsland view={SOLID_SETTINGS_PAGES.modules} />
    </div>
  )
}

describe('Solid Settings pages in the React Settings', () => {
  it('draws Modules, and keeps it through a Settings re-render', async () => {
    interact(() => root.render(<SettingsLike n={1} />))
    await vi.waitFor(() => expect(host.querySelector('.modules')).not.toBeNull())
    const page = host.querySelector('.modules')
    const sw = [...host.querySelectorAll<HTMLElement>('[role="switch"]')].find(
      (s) => s.getAttribute('aria-label') === 'Motivation',
    )
    await interactAsync(async () => sw?.click())
    expect(useStore.getState().S.modules).toEqual({ motivation: false })
    interact(() => root.render(<SettingsLike n={2} />))
    expect(host.querySelector('.modules')).toBe(page)
    expect(sw?.getAttribute('aria-checked')).toBe('false')
  })
  it('contains a page that throws', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    interact(() => root.render(<SolidIsland view={SOLID_SETTINGS_PAGES['api-tokens']} />))
    await vi.waitFor(() => expect(error).toHaveBeenCalled())
    await vi.waitFor(() => expect(host.textContent).toContain('This screen could not be drawn.'))
    error.mockRestore()
  })
})
