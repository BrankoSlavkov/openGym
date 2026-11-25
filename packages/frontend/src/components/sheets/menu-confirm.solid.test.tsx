/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid menu and confirm sheets (A2), drawn by the Solid sheet host.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Modals from '../Modals.solid.tsx'
import { menuSheet } from './MenuSheet.solid.tsx'
import { confirmSheet } from './ConfirmSheet.solid.tsx'
import { useUI } from '../../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
  interact(() => root.render(() => <Modals />))
})
afterEach(() => {
  interact(() => useUI.setState({ sheets: [] }))
  interact(() => root.unmount())
  host.remove()
  document.body.style.position = ''
})
const rows = () => [...host.querySelectorAll<HTMLElement>('.menu-item')]
const labels = () => rows().map((r) => r.querySelector('.tt')!.textContent)

describe('menuSheet (Solid)', () => {
  it('draws groups with headers, leaves empty ones out, runs the tapped action and closes', () => {
    const edit = vi.fn()
    interact(() =>
      menuSheet({
        title: 'Set 2',
        subtitle: 'Bench press',
        sections: [
          {
            title: 'Change',
            items: [{ icon: 'edit', label: 'Edit', onClick: edit }, null, { label: 'Toggle', on: true }],
          },
          { title: 'Empty', items: [false, null] },
          { items: [{ label: 'Remove', danger: true, disabled: true }] },
        ],
      }),
    )
    expect(host.querySelector('[role="dialog"]')!.getAttribute('aria-label')).toBe('Set 2')
    expect([...host.querySelectorAll('.menu-sec')].map((h) => h.textContent)).toEqual(['Change'])
    expect(labels()).toEqual(['Edit', 'Toggle', 'Remove'])
    expect(rows()[1]!.querySelector('.menu-on.is-on')).not.toBeNull()
    expect(rows()[2]!.className).toContain('danger')
    expect(rows()[2]!.getAttribute('role')).toBeNull() // disabled: not a button
    interact(() => rows()[0]!.click())
    expect(edit).toHaveBeenCalledTimes(1)
    expect(useUI.getState().sheets).toHaveLength(0)
  })

  it('folds the rare part into one More row that opens in place, from the keyboard too', () => {
    interact(() =>
      menuSheet({
        sections: [
          { items: [{ label: 'Swap' }] },
          { more: [{ title: 'Rare', items: [{ label: 'Notes' }, { label: 'History' }] }] },
          { items: [{ label: 'Remove', danger: true }] },
        ],
      }),
    )
    expect(labels()).toEqual(['Swap', 'More', 'Remove'])
    const more = rows()[1]!
    expect(more.querySelector('.ss')!.textContent).toBe('Notes, History')
    expect(more.getAttribute('aria-expanded')).toBe('false')
    interact(() => more.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(labels()).toEqual(['Swap', 'Notes', 'History', 'Remove'])
    expect(useUI.getState().sheets).toHaveLength(1)
    expect(document.activeElement).toBe(rows()[1])
  })

  it('shows a lone folded row as it is and leaves an empty fold out', () => {
    interact(() => menuSheet({ sections: [{ more: [{ items: [{ label: 'Only' }] }] }, { more: [{ items: [null] }] }] }))
    expect(labels()).toEqual(['Only'])
  })
})

describe('confirmSheet (Solid)', () => {
  it('is a centred dialog that confirms or cancels, closing either way', () => {
    const yes = vi.fn()
    const no = vi.fn()
    interact(() =>
      confirmSheet({ title: 'Delete?', message: 'Gone for good.', danger: true, onConfirm: yes, onCancel: no }),
    )
    expect(host.querySelector('.center h3')!.textContent).toBe('Delete?')
    interact(() => host.querySelector<HTMLButtonElement>('.btn.danger')!.click())
    expect(yes).toHaveBeenCalled()
    expect(useUI.getState().sheets).toHaveLength(0)
    interact(() => confirmSheet({ message: 'Sure?', onCancel: no }))
    expect(host.querySelector('.btn.primary')!.textContent).toBe('Confirm')
    interact(() => host.querySelector<HTMLButtonElement>('.btn.ghost')!.click())
    expect(no).toHaveBeenCalled()
  })

  it('offers one locked button with noCancel', () => {
    interact(() => confirmSheet({ message: 'Allow it next.', noCancel: true, locked: true, confirmText: 'Continue' }))
    expect(host.querySelectorAll('button')).toHaveLength(1)
    expect(useUI.getState().sheets[0]!.locked).toBe(true)
  })
})
