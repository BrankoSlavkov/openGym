/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The card header in Solid: the icon square or a bare glyph, the eyebrow and subtitle only when
// given, and `open` making the text the card's one primary button, named by the title and described
// by the eyebrow and subtitle, with the trailing control beside it, never inside it.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import CardHead from './CardHead.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
})

describe('CardHead (Solid)', () => {
  it('a plain header: icon square with its tint, title, no eyebrow or subtitle, no button', () => {
    interact(() => root.render(() => <CardHead icon="scale" tint="var(--teal)" title="Body weight" class="bw-head" />))
    const head = host.querySelector<HTMLElement>('.card-head')!
    expect(head.className).toBe('card-head bw-head')
    expect(head.querySelector<HTMLElement>('.lrow-i')!.style.background).toBe('var(--teal)')
    expect(head.querySelector('.lrow-i svg[data-icon="scale"]')).not.toBeNull()
    expect(head.querySelector('.card-head-title')!.textContent).toBe('Body weight')
    expect(head.querySelector('.lbl2')).toBeNull()
    expect(head.querySelector('.card-head-sub')).toBeNull()
    expect(head.querySelector('button')).toBeNull()
  })

  it('open: one primary button named by the title, described by eyebrow and subtitle, the action beside it', () => {
    const onClick = vi.fn()
    const onX = vi.fn()
    interact(() =>
      root.render(() => (
        <CardHead
          glyph={<span class="g">*</span>}
          eyebrow="Recovery"
          title="Legs are rested"
          sub="Go for it"
          open={{ onClick, haspopup: 'dialog' }}
          action={
            <button type="button" class="x" onClick={onX} aria-label="Hide">
              x
            </button>
          }
        />
      )),
    )
    const main = host.querySelector<HTMLButtonElement>('.card-head-main.tap-main')!
    expect(main.getAttribute('aria-haspopup')).toBe('dialog')
    const title = host.querySelector('.card-head-title')!
    expect(main.getAttribute('aria-labelledby')).toBe(title.id)
    const described = main.getAttribute('aria-describedby')!.split(' ')
    expect(described.map((id) => document.getElementById(id)!.textContent)).toEqual(['Recovery', 'Go for it'])
    expect(host.querySelectorAll('.card-head-g .g').length).toBe(1)
    const x = host.querySelector<HTMLButtonElement>('button.x')!
    expect(main.contains(x)).toBe(false)
    interact(() => x.click())
    expect(onX).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
    interact(() => main.click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('toggle: the whole head folds the card, with its state and chevron', () => {
    const onToggle = vi.fn()
    interact(() =>
      root.render(() => <CardHead icon="trophy" title="Challenges" toggle={{ expanded: true, onToggle }} />),
    )
    const btn = host.querySelector<HTMLButtonElement>('.card-head-toggle')!
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(btn.querySelector('svg[data-icon="chevronUp"]')).not.toBeNull()
    interact(() => btn.click())
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
})
