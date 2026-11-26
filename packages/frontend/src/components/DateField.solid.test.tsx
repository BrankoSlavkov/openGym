/** @jsxImportSource @solidjs/web */
import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// openGym's own date field and picker (#809), the Solid one (DateField.solid.tsx, B2): ISO in, ISO
// out, min/max respected, today one tap away, months and years reachable, the profile's first
// weekday, and the labels a screen reader reads out. The same cases as DateField.test.tsx (React).
import { describe, expect, it, beforeEach, afterEach, vi } from 'vite-plus/test'
import { createSignal, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { useStore } from '../store/useStore.ts'
import { useUI } from '../store/useUI.ts'
import { todayISO } from '../lib/format.ts'
import DateField, { type DateFieldProps } from './DateField.solid.tsx'
import { pickDate, dateValue } from './DateField.test-util.ts'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { mountAnySheet } from './sheets/top-sheet.test-util.ts'

const mounted: TestRoot[] = []
function mount(view: () => JSX.Element) {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  mounted.push(root)
  interact(() => root.render(view))
  return host
}
// The picker the field opened, mounted like Modals would.
function openPicker(host: HTMLDivElement, i = 0) {
  interact(() => {
    host.querySelectorAll<HTMLElement>('[data-datefield]')[i].click()
  })
  return mountAnySheet(mounted)
}
type HarnessProps = Omit<DateFieldProps, 'value' | 'onChange'> & { initial: string; onChange?: (value: string) => void }
function Harness(props: HarnessProps) {
  const [v, setV] = createSignal(untrack(() => props.initial))
  return (
    <DateField
      value={v()}
      onChange={(x) => {
        setV(x)
        props.onChange?.(x)
      }}
      label="Date"
      min={props.min}
      max={props.max}
    />
  )
}
const days = (p: HTMLDivElement) => [...p.querySelectorAll<HTMLButtonElement>('[data-iso]')]
const title = (p: ParentNode) => $(p, '[data-datep-title] .datep-t').textContent

describe('DateField (Solid)', () => {
  beforeEach(async () => {
    useUI.setState({ sheets: [], toast: vi.fn() })
    useStore.setState((s) => ({ S: { ...s.S, weekStart: 1 } }))
    document.body.innerHTML = ''
  })
  afterEach(() => {
    interact(() => {
      mounted.splice(0).forEach((r) => r.unmount())
    })
    vi.useRealTimers()
  })

  it('shows the date the way the app writes it and keeps the ISO value', () => {
    const host = mount(() => <Harness initial="2026-08-25" />)
    const field = host.querySelector<HTMLInputElement>('[data-datefield]')
    expect(requiredTestValue(field).tagName).toBe('BUTTON')
    expect(requiredTestValue(field).value).toBe('2026-08-25')
    expect($(requiredTestValue(field), 'time').getAttribute('datetime')).toBe('2026-08-25')
    expect(requiredTestValue(field).textContent).toMatch(/25 Aug 2026/)
    expect(requiredTestValue(field).getAttribute('aria-label')).toMatch(/^Date: .*25 Aug 2026/)
    expect(host.querySelector('input')).toBeNull()
  })

  it('opens on the value’s month, marks it and hands back an ISO string', () => {
    const onChange = vi.fn()
    const host = mount(() => <Harness initial="2026-08-25" onChange={onChange} />)
    const p = openPicker(host)
    expect(title(p)).toBe('August 2026')
    expect(days(p)).toHaveLength(31)
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-25"]').getAttribute('aria-pressed')).toBe('true')
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-25"]').getAttribute('aria-label')).toMatch(/25 Aug 2026/)
    interact(() => {
      $<HTMLButtonElement>(p, '[data-iso="2026-08-03"]').click()
    })
    expect(onChange).toHaveBeenCalledWith('2026-08-03')
    expect(useUI.getState().sheets).toHaveLength(0)
    expect(dateValue(host)).toBe('2026-08-03')
  })

  it('disables days after max and before min, and the arrows that would leave the range', () => {
    const host = mount(() => <Harness initial="2026-08-10" min="2026-08-05" max="2026-08-20" />)
    const p = openPicker(host)
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-04"]').disabled).toBe(true)
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-05"]').disabled).toBe(false)
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-20"]').disabled).toBe(false)
    expect($<HTMLButtonElement>(p, '[data-iso="2026-08-21"]').disabled).toBe(true)
    expect($<HTMLButtonElement>(p, '[aria-label="Previous month"]').disabled).toBe(true)
    expect($<HTMLButtonElement>(p, '[aria-label="Next month"]').disabled).toBe(true)
    interact(() => {
      $<HTMLButtonElement>(p, '[data-iso="2026-08-25"]').click()
    })
    expect(dateValue(host)).toBe('2026-08-10')
  })

  it('with max = today, the future cannot be picked and Today is one tap', () => {
    const today = todayISO()
    const host = mount(() => <Harness initial="2020-01-02" max={today} />)
    expect(pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2099-01-01')).toBe(false)
    expect(dateValue(host)).toBe('2020-01-02')
    const p = openPicker(host)
    interact(() => {
      ;requiredTestValue([...p.querySelectorAll('button')].find((b) => b.textContent === 'Today')).click()
    })
    expect(dateValue(host)).toBe(today)
    // Opened again, it sits on this month with today ringed and picked.
    const again = openPicker(host)
    expect($(again, '[aria-current="date"]').dataset.iso).toBe(today)
    expect($(again, '[aria-current="date"]').getAttribute('aria-pressed')).toBe('true')
  })

  it('hides Today when today is outside the range', () => {
    const host = mount(() => <Harness initial="2020-01-02" max="2020-12-31" />)
    const p = openPicker(host)
    expect([...p.querySelectorAll('button')].some((b) => b.textContent === 'Today')).toBe(false)
  })

  it('steps months with the arrows, across the year', () => {
    const host = mount(() => <Harness initial="2026-01-15" />)
    const p = openPicker(host)
    interact(() => {
      $<HTMLButtonElement>(p, '[aria-label="Previous month"]').click()
    })
    expect(title(p)).toBe('December 2025')
    expect(days(p)).toHaveLength(31)
    interact(() => {
      $<HTMLButtonElement>(p, '[aria-label="Next month"]').click()
    })
    interact(() => {
      $<HTMLButtonElement>(p, '[aria-label="Next month"]').click()
    })
    expect(title(p)).toBe('February 2026')
    expect(days(p)).toHaveLength(28)
  })

  it('jumps years and months from the title', () => {
    const host = mount(() => <Harness initial="2026-08-25" max="2026-09-30" />)
    expect(pickDate(host.querySelector<HTMLInputElement>('[data-datefield]'), '2019-03-07')).toBe(true)
    expect(dateValue(host)).toBe('2019-03-07')
    // A month after max is not offered.
    const p = openPicker(host)
    interact(() => {
      $(p, '[data-datep-title]').click()
    })
    interact(() => {
      $<HTMLButtonElement>(p, '[aria-label="Next year"]').click()
    })
    for (let i = 0; i < 7; i++)
      interact(() => {
        $<HTMLButtonElement>(p, '[aria-label="Next year"]').click()
      })
    expect($(p, '[data-year]').dataset.year).toBe('2026')
    expect($<HTMLButtonElement>(p, '[aria-label="Next year"]').disabled).toBe(true)
    expect($<HTMLButtonElement>(p, '[data-month="8"]').disabled).toBe(false)
    expect($<HTMLButtonElement>(p, '[data-month="9"]').disabled).toBe(true)
  })

  it('starts the week on the profile’s first weekday', () => {
    // 1 Sep 2026 is a Tuesday.
    const host = mount(() => <Harness initial="2026-09-10" />)
    let p = openPicker(host)
    const heads = () => [...p.querySelectorAll<HTMLElement>('.cal-h')].map((h) => h.textContent)
    const blanks = () =>
      [...requiredTestValue(p.querySelector<HTMLElement>('.cal-grid')).children].filter((c) => !c.classList.contains('cal-h') && !c.getAttribute('data-iso')).length
    expect(heads()[0]).toBe('Mo')
    expect(blanks()).toBe(1)
    interact(() => {
      useUI.getState().closeAll()
    })
    interact(() => {
      useStore.setState((s) => ({ S: { ...s.S, weekStart: 0 } }))
    })
    p = openPicker(host)
    expect(heads()[0]).toBe('Su')
    expect(blanks()).toBe(2)
  })

  it('moves by keyboard: arrows by day and week, PageDown by month, clamped to max', () => {
    const host = mount(() => <Harness initial="2026-08-25" max="2026-09-02" />)
    const p = openPicker(host)
    const grid = p.querySelector<HTMLElement>('.cal-grid')
    const key = (k: string) =>
      interact(() => {
        requiredTestValue(grid).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))
      })
    const focused = () => $(p, '[data-iso][tabindex="0"]').dataset.iso
    expect(focused()).toBe('2026-08-25')
    key('ArrowRight')
    expect(focused()).toBe('2026-08-26')
    key('ArrowUp')
    expect(focused()).toBe('2026-08-19')
    key('PageDown')
    expect(title(p)).toBe('September 2026')
    expect(focused()).toBe('2026-09-02')
    key('ArrowLeft')
    key('ArrowLeft')
    expect(title(p)).toBe('August 2026')
    expect(focused()).toBe('2026-08-31')
  })
})
