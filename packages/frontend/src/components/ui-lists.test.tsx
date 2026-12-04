/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid list, choice and picker controls (ui.solid.ts), EmptyState and Glyph.
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  Check,
  MenuButton,
  MultiSelectRow,
  Row,
  SearchField,
  Section,
  Segmented,
  SelectRow,
  VALUE_BESIDE_MAX,
} from './ui.solid.ts'
import EmptyState from './EmptyState.solid.tsx'
import Glyph, { EmojiText } from './Glyph.solid.tsx'
import { useUI } from '../store/useUI.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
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
const draw = (view: () => import('solid-js').Element) => interact(() => root.render(view))
// The top sheet, as the sheet host draws it (here into a host of its own).
const drawTopSheet = () => {
  const sheet = useUI.getState().sheets.at(-1)!
  const el = document.createElement('div')
  host.appendChild(el)
  const r = mountRoot(el)
  interact(() => r.render(() => sheet.view(() => useUI.getState().closeSheet(sheet.id))))
  return el
}
const OPTS = [
  { value: 'kg', label: 'Kilograms' },
  { value: 'lb', label: 'Pounds', subtitle: 'US' },
]

describe('Section and Row (Solid)', () => {
  it('draws the grouped list, a tappable row as a button', () => {
    const onClick = vi.fn()
    draw(() => (
      <Section title="Units" footer="Applies everywhere.">
        <Row
          icon="timer"
          iconTint="red"
          title="Rest"
          subtitle="After a set"
          value="2:00"
          accessory="chevron"
          onClick={onClick}
        />
        <Row title="Plain" accessory="check" />
      </Section>
    ))
    expect(host.querySelector('.sect-t')!.textContent).toBe('Units')
    expect(host.querySelector('.sect-f')!.textContent).toBe('Applies everywhere.')
    const [a, b] = host.querySelectorAll<HTMLElement>('.lrow')
    expect(a!.tagName).toBe('BUTTON')
    expect(a!.className).toBe('lrow tap')
    expect(a!.querySelector<HTMLElement>('.lrow-i')!.style.getPropertyValue('--tint')).toBe('red')
    expect(a!.querySelector('.lrow-v')!.textContent).toBe('2:00')
    expect(a!.querySelector('.lrow-c')).not.toBeNull()
    expect(b!.tagName).toBe('DIV')
    expect(b!.querySelector('.lrow-k')).not.toBeNull()
    interact(() => a!.click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('puts a long worded value under the text only with an icon and a subtitle', () => {
    const long = 'Wie die Arbeitssätze'
    expect(long.length).toBeGreaterThan(VALUE_BESIDE_MAX)
    draw(() => (
      <>
        <Row icon="timer" title="Pause" subtitle="Nach dem Satz" value={long} />
        <Row icon="timer" title="Pause" subtitle="Nach dem Satz" value="2:00" />
        <Row title="x" subtitle="y" value={long} />
      </>
    ))
    expect([...host.querySelectorAll('.lrow')].map((r) => r.classList.contains('lrow-vlong'))).toEqual([
      true,
      false,
      false,
    ])
  })
})

describe('choices (Solid)', () => {
  it('Segmented slides its pill to the value and names buttons for their card', () => {
    const [v, setV] = createSignal('kg')
    draw(() => <Segmented of="Body weight" options={OPTS} value={v()} onChange={setV} />)
    const seg = host.querySelector<HTMLElement>('.seg')!
    expect(seg.style.getPropertyValue('--n')).toBe('2')
    expect(seg.style.getPropertyValue('--i')).toBe('0')
    const lb = host.querySelectorAll('button')[1]!
    expect(lb.getAttribute('aria-label')).toBe('Body weight: Pounds')
    interact(() => lb.click())
    expect(seg.style.getPropertyValue('--i')).toBe('1')
    expect(lb.className).toBe('on')
    expect(lb.getAttribute('aria-pressed')).toBe('true')
  })

  it('Check toggles', () => {
    const onChange = vi.fn()
    draw(() => <Check checked class="x" label="Done" size="20px" onChange={onChange} />)
    const c = host.querySelector<HTMLButtonElement>('[role="checkbox"]')!
    expect(c.className).toBe('chk on x')
    expect(c.style.width).toBe('20px')
    interact(() => c.click())
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('SearchField clears only while it holds text', () => {
    const [q, setQ] = createSignal('')
    draw(() => <SearchField value={q()} onInput={(e) => setQ(e.currentTarget.value)} onClear={() => setQ('')} />)
    expect(host.querySelector('.clear')).toBeNull()
    interact(() => setQ('bench'))
    interact(() => host.querySelector<HTMLButtonElement>('.clear')!.click())
    expect(q()).toBe('')
  })
})

describe('pickers (Solid)', () => {
  it('SelectRow shows the chosen label and picks from its sheet', () => {
    const [v, setV] = createSignal('kg')
    draw(() => <SelectRow title="Unit" options={OPTS} value={v()} onChange={setV} />)
    expect(host.querySelector('.lrow-v')!.textContent).toBe('Kilograms')
    interact(() => host.querySelector<HTMLButtonElement>('.lrow')!.click())
    const sheet = drawTopSheet()
    expect(sheet.querySelector('h3')!.textContent).toBe('Unit')
    expect(sheet.querySelectorAll('.lrow-k')).toHaveLength(1)
    expect(sheet.querySelector('.lrow-s')!.textContent).toBe('US')
    interact(() => sheet.querySelectorAll<HTMLButtonElement>('.lrow')[1]!.click())
    expect(v()).toBe('lb')
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(host.querySelector('.lrow-v')!.textContent).toBe('Pounds')
  })

  it('filters with a search and says when nothing matches', () => {
    draw(() => (
      <SelectRow
        title="Unit"
        options={OPTS}
        value="kg"
        onChange={() => {}}
        search={{ placeholder: 'Find', emptyLabel: 'Nothing', match: (o, q) => (o.label as string).includes(q) }}
      />
    ))
    interact(() => host.querySelector<HTMLButtonElement>('.lrow')!.click())
    const sheet = drawTopSheet()
    const input = sheet.querySelector<HTMLInputElement>('.picker-search input')!
    const type = (s: string) =>
      interact(() => {
        input.value = s
        input.dispatchEvent(new InputEvent('input', { bubbles: true }))
      })
    type('Pou')
    expect(sheet.querySelectorAll('.sect-b .lrow')).toHaveLength(1)
    type('zzz')
    expect(sheet.querySelector('.empty')!.textContent).toBe('Nothing')
  })

  it('MenuButton names the choice and opens the same sheet', () => {
    draw(() => <MenuButton title="Period" options={OPTS} value="lb" onChange={() => {}} />)
    const b = host.querySelector<HTMLButtonElement>('.menu-btn')!
    expect(b.getAttribute('aria-label')).toBe('Period: Pounds')
    interact(() => b.click())
    expect(useUI.getState().sheets).toHaveLength(1)
  })

  it('MultiSelectRow sums up the picks and toggles them in its sheet', () => {
    const onToggle = vi.fn()
    draw(() => <MultiSelectRow title="Units" options={OPTS} values={['lb']} onToggle={onToggle} noneLabel="None" />)
    expect(host.querySelector('.lrow-v')!.textContent).toBe('Pounds')
    interact(() => host.querySelector<HTMLButtonElement>('.lrow')!.click())
    const sheet = drawTopSheet()
    const kg = sheet.querySelectorAll<HTMLButtonElement>('.lrow')[0]!
    interact(() => kg.click())
    expect(onToggle).toHaveBeenCalledWith('kg')
    expect(kg.className).toBe('lrow tap on')
    interact(() => sheet.querySelector<HTMLButtonElement>('.btn.primary')!.click())
    expect(useUI.getState().sheets).toHaveLength(0)
  })
})

describe('EmptyState and Glyph (Solid)', () => {
  it('EmptyState carries its icon, words and actions', () => {
    draw(() => (
      <EmptyState icon="calendar" title="No workouts" text="Log one" class="mine" tour="t">
        <button>Go</button>
      </EmptyState>
    ))
    const e = host.querySelector('.empty-state')!
    expect(e.classList.contains('mine')).toBe(true)
    expect(e.getAttribute('data-tour')).toBe('t')
    expect(e.querySelector('svg[data-icon="calendar"]')).not.toBeNull()
    expect(e.querySelector('.empty-acts button')!.textContent).toBe('Go')
    expect(e.textContent).toContain('No workouts')
  })

  it('Glyph carries icon and emoji; EmojiText splits a line', () => {
    draw(() => (
      <>
        <Glyph icon="flame" emoji="🔥" />
        <Glyph icon="medal" label="Gold" />
        <EmojiText text="Ready 🎉" icon="trophy" />
        <EmojiText text="Plain" />
      </>
    ))
    const [a, b] = host.querySelectorAll('.glyph')
    expect(a!.querySelector('svg[data-icon="flame"]')).not.toBeNull()
    expect(a!.querySelector('.glyph-e')!.textContent).toBe('🔥')
    expect(a!.getAttribute('aria-hidden')).toBe('true')
    expect(b!.getAttribute('role')).toBe('img')
    expect(b!.getAttribute('aria-label')).toBe('Gold')
    expect(host.querySelectorAll('.glyph')[2]!.querySelector('.glyph-e')!.textContent).toBe('🎉')
    expect(host.textContent).toContain('Plain')
  })
})
