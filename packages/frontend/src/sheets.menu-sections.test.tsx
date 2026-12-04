import { requiredTestValue } from './test-required.ts'
// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { useUI } from './store/useUI.ts'
import { menuSheet } from './components/sheets/MenuSheet.tsx'
import { interact, mountRoot, type TestRoot } from './test-mount.ts'

// menuSheet's `sections` (v1.3.11): a long menu in groups with small headers; a group with
// nothing left in it after the falsy items are dropped goes, header and all.
let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  useUI.setState({ sheets: [] })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  useUI.setState({ sheets: [] })
})

const show = () => {
  const sheet = useUI.getState().sheets.at(-1)
  void interact(() =>
    root.render(() => requiredTestValue(sheet).view(() => useUI.getState().closeSheet(requiredTestValue(sheet).id))),
  )
}

describe('menuSheet sections', () => {
  it('renders each group with its header, skips empty ones, and runs the tapped action', () => {
    const swap = vi.fn()
    menuSheet({
      title: 'Bench',
      sections: [
        { title: 'Today', items: [{ icon: 'swap', label: 'Swap exercise', onClick: swap }, false] },
        { title: 'Nothing here', items: [null, false] },
        { items: [{ icon: 'gear', label: 'Workout settings', accent: true, chevron: true }] },
        { items: [{ icon: 'trash', label: 'Remove exercise', danger: true }] },
      ],
    })
    show()
    const groups = [...host.querySelectorAll<HTMLElement>('.menu-group')]
    expect(groups.map((g) => g.querySelector<HTMLElement>('.menu-sec')?.textContent ?? null)).toEqual([
      'Today',
      null,
      null,
    ])
    expect(groups.map((g) => [...g.querySelectorAll<HTMLElement>('.menu-item .tt')].map((e) => e.textContent))).toEqual(
      [['Swap exercise'], ['Workout settings'], ['Remove exercise']],
    )
    expect(host.querySelector<HTMLElement>('.menu-item.accent .menu-chev')).toBeTruthy()
    expect(requiredTestValue(host.querySelector<HTMLElement>('.menu-item.danger .tt')).textContent).toBe(
      'Remove exercise',
    )
    void interact(() => requiredTestValue(host.querySelector<HTMLElement>('.menu-item')).click())
    expect(swap).toHaveBeenCalledOnce()
    expect(useUI.getState().sheets).toEqual([])
  })

  it('still takes a flat `items` list', () => {
    menuSheet({ items: [{ label: 'One' }, null, { label: 'Two' }] })
    show()
    expect([...host.querySelectorAll<HTMLElement>('.menu-item .tt')].map((e) => e.textContent)).toEqual(['One', 'Two'])
    expect(host.querySelector<HTMLElement>('.menu-sec')).toBeNull()
  })

  // v1.4.4 ("the ⋯ menu has a lot lot lot"): the rarely used rows fold under one More row.
  describe('the More fold', () => {
    const remove = { icon: 'trash', label: 'Remove exercise', danger: true }
    const fold = (more: import('./components/sheets/MenuSheet.tsx').MenuSection[]) =>
      menuSheet({
        title: 'Bench',
        sections: [{ items: [{ label: 'Add note' }, { label: 'Swap exercise' }] }, { more }, { items: [remove] }],
      })
    const labels = () => [...host.querySelectorAll<HTMLElement>('.menu-item .tt')].map((e) => e.textContent)

    it('shows one More row naming what is inside, and opens the groups in its place, Remove still last', () => {
      const moveUp = vi.fn()
      fold([
        { title: 'Exercise', items: [{ label: 'Exercise settings' }, null, { label: 'How to do it' }] },
        { title: 'Order and supersets', items: [{ label: 'Move up', onClick: moveUp }] },
        { title: 'Empty', items: [false] },
      ])
      show()
      expect(labels()).toEqual(['Add note', 'Swap exercise', 'More', 'Remove exercise'])
      const more = host.querySelector<HTMLElement>('.menu-more')
      expect(requiredTestValue(more).getAttribute('role')).toBe('button')
      expect(requiredTestValue(more).getAttribute('aria-expanded')).toBe('false')
      expect(requiredTestValue(requiredTestValue(more).querySelector<HTMLElement>('.ss')).textContent).toBe(
        'Exercise settings, How to do it, Move up',
      )
      void interact(() => requiredTestValue(more).click())
      // Opening it is not a pick: the sheet stays.
      expect(useUI.getState().sheets.length).toBe(1)
      expect(host.querySelector<HTMLElement>('.menu-more')).toBeNull()
      expect(labels()).toEqual([
        'Add note',
        'Swap exercise',
        'Exercise settings',
        'How to do it',
        'Move up',
        'Remove exercise',
      ])
      expect([...host.querySelectorAll<HTMLElement>('.menu-sec')].map((e) => e.textContent)).toEqual([
        'Exercise',
        'Order and supersets',
      ])
      // Focus lands on the first row it revealed, for the keyboard and the screen reader.
      expect(document.activeElement?.querySelector<HTMLElement>('.tt')?.textContent).toBe('Exercise settings')
      void interact(() =>
        requiredTestValue(
          [...host.querySelectorAll<HTMLElement>('.menu-item')].find((e) => e.textContent.includes('Move up')),
        ).click(),
      )
      expect(moveUp).toHaveBeenCalledOnce()
      expect(useUI.getState().sheets).toEqual([])
    })

    it('opens from the keyboard too', () => {
      fold([{ items: [{ label: 'One' }, { label: 'Two' }] }])
      show()
      void interact(() =>
        requiredTestValue(host.querySelector<HTMLElement>('.menu-more')).dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
        ),
      )
      expect(labels()).toEqual(['Add note', 'Swap exercise', 'One', 'Two', 'Remove exercise'])
    })

    it('shows a lone folded row as it is, and leaves an empty fold out', () => {
      fold([{ items: [null, { label: 'Rename workout' }] }, { items: [false] }])
      show()
      expect(host.querySelector<HTMLElement>('.menu-more')).toBeNull()
      expect(labels()).toEqual(['Add note', 'Swap exercise', 'Rename workout', 'Remove exercise'])
      void interact(() => root.render(null))
      useUI.setState({ sheets: [] })
      fold([{ items: [null] }])
      show()
      expect(labels()).toEqual(['Add note', 'Swap exercise', 'Remove exercise'])
    })
  })
})
