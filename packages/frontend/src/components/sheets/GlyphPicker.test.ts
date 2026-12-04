// @vitest-environment happy-dom
// The glyph picker (Solid) as the app opens it: a sheet the React sheet host draws, through a
// SolidIsland (shell/solid-sheet.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { glyphPicker } from '../../sheets.tsx'
import { GLYPH_GROUPS } from '../../lib/glyphs.ts'
import { useUI } from '../../store/useUI.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../../test-mount.ts'

let root: TestRoot
let host: HTMLDivElement
beforeEach(() => {
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

const drawTop = () => {
  const sheet = useUI.getState().sheets.at(-1)!
  interact(() => root.render(() => sheet.view(() => useUI.getState().closeSheet(sheet.id))))
}

describe('the glyph picker (Solid, in the React sheet host)', () => {
  it('shows every group, marks the current glyph, and picks one', async () => {
    const onPick = vi.fn()
    const first = GLYPH_GROUPS[0]!.items[0]!
    const other = GLYPH_GROUPS[1]!.items[0]!
    // Loaded when opened (sheets.tsx), so opening it is awaited.
    await interactAsync(() => glyphPicker(first, onPick))
    drawTop()
    expect(host.querySelector('h3')!.textContent).toBe('Pick an icon')
    expect(host.querySelectorAll('.sect-t')).toHaveLength(GLYPH_GROUPS.length)
    expect(host.querySelector('.glyph-cell.on')!.getAttribute('aria-label')).toBe(first)
    const cell = host.querySelector<HTMLButtonElement>(`.glyph-cell[aria-label="${other}"]`)!
    expect(cell.querySelector(`svg[data-icon="${other}"]`)).not.toBeNull()
    interact(() => cell.click())
    expect(onPick).toHaveBeenCalledWith(other)
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})
