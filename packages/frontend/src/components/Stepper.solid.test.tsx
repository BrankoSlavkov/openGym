/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid stepper against the same cases as the React one (ui.test.tsx).
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import Stepper, { type StepperProps } from './Stepper.solid.tsx'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'

let host: HTMLDivElement, root: TestRoot
beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

function pointer(target: EventTarget, type: string) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'button', { value: 0 })
  interact(() => target.dispatchEvent(event))
}
// Controlled like every real caller: the owner keeps the value.
const mount = (initial: number, onChange: (v: number) => void, props: Partial<StepperProps> = {}) => {
  interact(() =>
    root.render(() => {
      const [v, setV] = createSignal(initial)
      return (
        <Stepper
          {...props}
          value={v()}
          onChange={(n) => {
            setV(n)
            onChange(n)
          }}
        />
      )
    }),
  )
  return {
    minus: host.querySelectorAll('button')[0]!,
    plus: host.querySelectorAll('button')[1]!,
    field: host.querySelector('input'),
  }
}

describe('Stepper (Solid)', () => {
  it('steps once for a short tap (pointerdown, pointerup, click)', () => {
    const onChange = vi.fn()
    const { plus } = mount(10, onChange)
    expect(plus.getAttribute('aria-label')).toBe('Increase')
    pointer(plus, 'pointerdown')
    pointer(plus, 'pointerup')
    interact(() => plus.click())
    expect(onChange.mock.calls).toEqual([[11]])
  })

  it('keeps working from the keyboard (click without a pointer)', () => {
    const onChange = vi.fn()
    const { plus } = mount(10, onChange, { step: 1 })
    interact(() => plus.click())
    expect(onChange).toHaveBeenCalledWith(11)
  })

  it('repeats while held, from the latest value, and swallows the trailing click', () => {
    const onChange = vi.fn()
    const { plus } = mount(10, onChange)
    pointer(plus, 'pointerdown')
    interact(() => vi.advanceTimersByTime(399))
    expect(onChange).not.toHaveBeenCalled()
    interact(() => vi.advanceTimersByTime(1 + 80))
    interact(() => vi.advanceTimersByTime(80))
    interact(() => vi.advanceTimersByTime(80))
    expect(onChange).toHaveBeenCalledTimes(3)
    expect(onChange).toHaveBeenLastCalledWith(13)
    pointer(plus, 'pointerup')
    interact(() => plus.click())
    interact(() => vi.advanceTimersByTime(1000))
    expect(onChange).toHaveBeenCalledTimes(3)
  })

  it('applies `min` to the buttons at once and to typing on leaving the field', () => {
    const onChange = vi.fn()
    const { minus, field } = mount(5, onChange, { step: 5, min: 1, decimal: false })
    interact(() => minus.click())
    expect(onChange).toHaveBeenLastCalledWith(1)
    const type = (value: string) =>
      interact(() => {
        field!.value = value
        field!.dispatchEvent(new InputEvent('input', { bubbles: true }))
      })
    type('')
    expect(field!.value).toBe('')
    type('7')
    expect(field!.value).toBe('7')
    type('')
    interact(() => field!.dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(onChange).toHaveBeenLastCalledWith(1)
    interact(() => field!.dispatchEvent(new FocusEvent('blur')))
    expect(field!.value).toBe('1')
  })

  it('uses the caller step rule, names, and disables', () => {
    const onChange = vi.fn()
    const { plus } = mount(61.3, onChange, {
      step: 2.5,
      onStep: (v, inc, dir) => v + inc * 10 + dir,
      ariaLabel: 'load',
    })
    expect(host.querySelector('button[aria-label="Decrease load"]')).not.toBeNull()
    interact(() => plus.click())
    expect(onChange).toHaveBeenCalledWith(87.3)
    interact(() => root.render(() => <Stepper value={1} disabled onChange={onChange} />))
    expect(
      [...host.querySelectorAll<HTMLButtonElement | HTMLInputElement>('button, input')].every((e) => e.disabled),
    ).toBe(true)
  })

  it('shows a word at a special value, the + still stepping from it', () => {
    const seen: number[] = []
    interact(() =>
      root.render(() => <Stepper value={0} step={5} unit="%" display="Bar" onChange={(v) => seen.push(v)} />),
    )
    expect(host.querySelector('.stp-word')!.textContent).toBe('Bar')
    expect(host.querySelector('input')).toBeNull()
    expect(host.textContent).not.toContain('%')
    interact(() => host.querySelectorAll('button')[1]!.click())
    expect(seen).toEqual([5])
  })

  it('wraps a labelled stepper and names its field and buttons after the label', () => {
    interact(() => root.render(() => <Stepper label="Reps" of="Set 2" unit="x" value={5} onChange={() => {}} />))
    expect(host.querySelector('.stp-w > .stp-l')!.textContent).toBe('Reps')
    expect(host.querySelector('input.num')!.getAttribute('aria-label')).toBe('Set 2: Reps')
    expect(host.querySelector('.val i')!.textContent).toBe('x')
    expect(host.querySelector('button')!.getAttribute('aria-label')).toBe('Set 2: Reps: Decrease')
  })
})
