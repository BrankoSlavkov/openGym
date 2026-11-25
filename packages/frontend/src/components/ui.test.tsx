import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { Slider, Stepper, NumberField, Switch, Row, numWidthCh, SLIDER_GRAB_PX } from './ui.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'


let host: HTMLElementTagNameMap['div'], root: TestRoot
beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  void interact(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

function pointer(target: EventTarget | null | undefined, type: string, { x = 0, y = 0, button = 0 } = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [k, v] of Object.entries({
    pointerId: 1,
    pointerType: 'touch',
    isPrimary: true,
    button,
    clientX: x,
    clientY: y,
  })) {
    Object.defineProperty(event, k, { configurable: true, value: v })
  }
  void interact(() => requiredTestValue(target).dispatchEvent(event))
  return event
}

describe('Slider', () => {
  // 300px track from x=100 to x=400 over 0..300 so 1px == 1 unit
  const mountSlider = (value: number, onChange: (value: number) => void) => {
    void interact(() => root.render(<Slider value={value} min={0} max={300} step={1} onChange={onChange} />))
    const el = requiredTestValue(host.querySelector<HTMLElement>('.sld'))
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 400,
      width: 300,
      top: 0,
      bottom: 20,
      height: 20,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    })
    return el
  }

  it('drags relative to the grab point when the touch lands on the knob', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange) // knob at x=180
    pointer(el, 'pointerdown', { x: 180 + SLIDER_GRAB_PX - 2 })
    expect(onChange).not.toHaveBeenCalled() // grabbing must not jump
    pointer(window, 'pointermove', { x: 180 + SLIDER_GRAB_PX - 2 + 60 })
    expect(onChange).toHaveBeenLastCalledWith(140) // moved by 60, not to the finger
    pointer(window, 'pointerup')
  })

  it('still jumps to the touched position away from the knob', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange)
    pointer(el, 'pointerdown', { x: 350 })
    expect(onChange).toHaveBeenLastCalledWith(250)
    pointer(window, 'pointermove', { x: 360 })
    expect(onChange).toHaveBeenLastCalledWith(260)
    pointer(window, 'pointerup')
  })
})

describe('Slider under dir=rtl', () => {
  // The Slider scales from inline-start: min sits on the left in LTR and on the right in
  // RTL. These cases pin the RTL behaviour — the pointer math, the grab point and the
  // arrow keys — the parts that would silently break if the direction handling were
  // dropped.
  beforeEach(() => {
    document.documentElement.dir = 'rtl'
  })
  afterEach(() => {
    document.documentElement.dir = 'ltr'
  })

  const mountSlider = (value: number, onChange: (value: number) => void) => {
    void interact(() => root.render(<Slider value={value} min={0} max={300} step={1} onChange={onChange} />))
    const el = requiredTestValue(host.querySelector<HTMLElement>('.sld'))
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 400,
      width: 300,
      top: 0,
      bottom: 20,
      height: 20,
      x: 100,
      y: 0,
      toJSON: () => ({}),
    })
    return el
  }

  it('reads the pointer from the physical right: the left end is near max, the right end near min', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange)
    pointer(el, 'pointerdown', { x: 110 }) // f = .033 → mirrored .967 → 290
    expect(onChange).toHaveBeenLastCalledWith(290)
    pointer(el, 'pointerdown', { x: 390 }) // f = .967 → mirrored .033 → 10
    expect(onChange).toHaveBeenLastCalledWith(10)
  })

  it('grabs the knob from the right end and drags relative to the finger', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange) // RTL knob sits at x=400-80=320
    pointer(el, 'pointerdown', { x: 320 + SLIDER_GRAB_PX - 2 })
    expect(onChange).not.toHaveBeenCalled() // grabbing must not jump
    pointer(window, 'pointermove', { x: 320 + SLIDER_GRAB_PX - 2 + 60 })
    expect(onChange).toHaveBeenLastCalledWith(20) // moved toward min by 60, not to the finger
    pointer(window, 'pointerup')
  })

  it('swaps the horizontal arrows in RTL and keeps the vertical arrows as they are', () => {
    const onChange = vi.fn()
    const el = mountSlider(50, onChange)
    // The arrow toward the inline-end (max) still increases — that is Left in RTL.
    const key = (k: string) => interact(() => requiredTestValue(el).dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })))
    void key('ArrowLeft')
    expect(onChange).toHaveBeenLastCalledWith(51)
    void key('ArrowRight')
    expect(onChange).toHaveBeenLastCalledWith(49)
    void key('ArrowUp')
    expect(onChange).toHaveBeenLastCalledWith(51)
    void key('ArrowDown')
    expect(onChange).toHaveBeenLastCalledWith(49)
  })
})

describe('Stepper', () => {
  // controlled like every real caller: the parent re-renders with the new value
  function Host({ initial, onChange, step, ...props }: Omit<React.ComponentProps<typeof Stepper>, 'value'> & { initial: number }) {
    const [v, setV] = React.useState(initial)
    return (
      <Stepper
        value={v}
        step={step}
        onChange={(n) => {
          setV(n)
          onChange(n)
        }}
        {...props}
      />
    )
  }
  const mountStepper = (value: number, onChange: (value: number) => void, step = 1) => {
    void interact(() => root.render(<Host initial={value} step={step} onChange={onChange} />))
    return host.querySelector<HTMLButtonElement>('button[aria-label="Increase"]')
  }

  it('steps once for a short tap (pointerdown, pointerup, click)', () => {
    const onChange = vi.fn()
    const plus = mountStepper(10, onChange)
    pointer(plus, 'pointerdown')
    pointer(plus, 'pointerup')
    void interact(() => requiredTestValue(plus).click())
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(11)
  })

  it('repeats while held and swallows the trailing click', () => {
    let value = 10
    const onChange = vi.fn((v) => {
      value = v
    })
    const plus = mountStepper(value, onChange)
    pointer(plus, 'pointerdown')
    void interact(() => vi.advanceTimersByTime(399))
    expect(onChange).not.toHaveBeenCalled()
    // one act per tick: in the browser every interval callback is its own task
    void interact(() => vi.advanceTimersByTime(1 + 80))
    void interact(() => vi.advanceTimersByTime(80))
    void interact(() => vi.advanceTimersByTime(80))
    expect(onChange).toHaveBeenCalledTimes(3)
    // each repeat builds on the latest value, not the one the hold started with
    expect(onChange).toHaveBeenLastCalledWith(13)
    pointer(plus, 'pointerup')
    void interact(() => requiredTestValue(plus).click())
    expect(onChange).toHaveBeenCalledTimes(3)
    void interact(() => vi.advanceTimersByTime(1000))
    expect(onChange).toHaveBeenCalledTimes(3) // nothing keeps ticking after release
  })

  // A minimum holds for the buttons at once but for typing only once the field is left, so a
  // field can be emptied to type a new number without the minimum landing in front of it.
  it('applies `min` to the buttons at once and to typing on leaving the field', () => {
    const onChange = vi.fn()
    function MinHost() {
      const [v, setV] = React.useState(5)
      return (
        <Stepper
          value={v}
          step={5}
          min={1}
          decimal={false}
          onChange={(n) => {
            setV(n)
            onChange(n)
          }}
        />
      )
    }
    void interact(() => root.render(<MinHost />))
    const minus = host.querySelector<HTMLButtonElement>('button[aria-label="Decrease"]')
    const field = host.querySelector<HTMLInputElement>('input.num')
    void interact(() => requiredTestValue(minus).click())
    expect(onChange).toHaveBeenLastCalledWith(1)
    const type = (value: string) => {
      requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(field).constructor.prototype, 'value')).set).call(field, value)
      requiredTestValue(field).dispatchEvent(new Event('input', { bubbles: true }))
    }
    interact(() => type(''))
    expect(requiredTestValue(field).value).toBe('')
    interact(() => type('7'))
    expect(requiredTestValue(field).value).toBe('7')
    interact(() => type(''))
    void interact(() => requiredTestValue(field).dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(onChange).toHaveBeenLastCalledWith(1)
    expect(requiredTestValue(field).value).toBe('1')
  })

  it('keeps working from the keyboard (click without a pointer)', () => {
    const onChange = vi.fn()
    const plus = mountStepper(10, onChange)
    void interact(() => requiredTestValue(plus).click())
    expect(onChange).toHaveBeenCalledWith(11)
  })

  it('names controls for their field when requested', () => {
    const onChange = vi.fn()
    void interact(() => root.render(<Host initial={10} step={1} onChange={onChange} ariaLabel="load" />))
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Decrease load"]')).toBeTruthy()
    expect(host.querySelector<HTMLButtonElement>('button[aria-label="Increase load"]')).toBeTruthy()
  })

  it('uses the caller step rule', () => {
    const onChange = vi.fn()
    void interact(() =>
      root.render(
        <Host
          initial={61.3}
          step={2.5}
          onChange={onChange}
          onStep={(value: number, increment: number, direction: number) => value + increment * 10 + direction}
        />,
      ),
    )
    void interact(() => $<HTMLButtonElement>(host, 'button[aria-label="Increase"]').click())
    expect(onChange).toHaveBeenCalledWith(87.3)
  })

  it('disables all editing controls', () => {
    const onChange = vi.fn()
    void interact(() => root.render(<Host initial={61.3} step={2.5} onChange={onChange} disabled />))
    const [minus, plus] = host.querySelectorAll('button')
    expect(minus.disabled).toBe(true)
    expect(plus.disabled).toBe(true)
    expect($<HTMLInputElement>(host, 'input').disabled).toBe(true)
    void interact(() => plus.click())
    expect(onChange).not.toHaveBeenCalled()
  })
})

describe('NumberField fit', () => {
  // A field that hugs its digits, for the big weight read-out where the unit sits right beside
  // the number. Digits are one ch each under tabular numerals; a decimal point is narrower.
  it('measures digits as one ch and a decimal point as half', () => {
    expect(numWidthCh('82')).toBe(2)
    expect(numWidthCh('82.5')).toBe(3.5)
    expect(numWidthCh('')).toBe(1)
  })

  // The width follows what is on screen while typing (the draft), not the last committed
  // number — otherwise clearing the field would leave a 2ch-wide box around a lone caret and
  // the digits typed next would be clipped until the parent caught up.
  it('tracks the draft on screen while typing, and stays unsized without fit', () => {
    const type = (el: HTMLInputElement|null, value: string) => {
      requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(el).constructor.prototype, 'value')).set).call(el, value)
      ;requiredTestValue(el).dispatchEvent(new Event('input', { bubbles: true }))
    }
    function Harness({ fit }: { fit?: boolean }) {
      const [v, setV] = useState(70)
      return <NumberField fit={fit} value={v} onChange={setV} />
    }
    void interact(() => root.render(<Harness fit />))
    const input = host.querySelector('input')
    expect(requiredTestValue(input).style.width).toBe('2ch')

    interact(() => type(input, ''))
    expect(requiredTestValue(input).value).toBe('')
    expect(requiredTestValue(input).style.width).toBe('1ch')

    interact(() => type(input, '82,5'))
    expect(requiredTestValue(input).value).toBe('82.5')
    expect(requiredTestValue(input).style.width).toBe('3.5ch')

    void interact(() => root.render(<Harness fit={false} />))
    expect($<HTMLInputElement>(host, 'input').style.width).toBe('')
  })
})

describe('NumberField whole numbers', () => {
  // Typed one key at a time, "8.5" in a reps field used to lose the "." on the second key and
  // then read the 5 as a second digit: 85 reps.
  it('takes 8.5 typed key by key as 8, not 85, and shows the whole number after blur', () => {
    const changes: Array<number> = []
    function Harness() {
      const [v, setV] = useState(10)
      return (
        <NumberField
          decimal={false}
          value={v}
          onChange={(n) => {
            changes.push(n)
            setV(n)
          }}
        />
      )
    }
    void interact(() => root.render(<Harness />))
    const input = host.querySelector('input')
    const type = (value: string) =>
      interact(() => {
        requiredTestValue(requiredTestValue(Object.getOwnPropertyDescriptor(requiredTestValue(input).constructor.prototype, 'value')).set).call(input, value)
        requiredTestValue(input).dispatchEvent(new Event('input', { bubbles: true }))
      })
    type('8')
    type(requiredTestValue(input).value + '.')
    type(requiredTestValue(input).value + '5')
    expect(changes).toEqual([8, 8, 8])
    expect(requiredTestValue(input).value).toBe('8.5')
    void interact(() => requiredTestValue(input).dispatchEvent(new FocusEvent('focusout', { bubbles: true })))
    expect(requiredTestValue(input).value).toBe('8')
    type('8,5')
    expect(changes.at(-1)).toBe(8)
  })
})

describe('NumberField select on tap', () => {
  // In WebKit the release of the tap that focused the field moves the caret and drops the
  // focus-time selection, so typing 65 over 62.5 read 6265.5. happy-dom cannot move a caret;
  // what it can show is that the release of that first tap is kept from doing so.
  const mouseup = (el: HTMLInputElement|null) => {
    const e = new MouseEvent('mouseup', { bubbles: true, cancelable: true })
    void interact(() => requiredTestValue(el).dispatchEvent(e))
    return e
  }
  const mount = () => {
    void interact(() => root.render(<NumberField value={62.5} onChange={() => {}} />))
    return host.querySelector('input')
  }

  it('keeps the selection through the release of the tap that focused it', () => {
    const input = mount()
    void interact(() => requiredTestValue(input).focus())
    expect(requiredTestValue(input).selectionStart).toBe(0)
    expect(requiredTestValue(input).selectionEnd).toBe(4)
    expect(mouseup(input).defaultPrevented).toBe(true)
  })

  it('lets a later tap on the focused field place the caret', () => {
    const input = mount()
    void interact(() => requiredTestValue(input).focus())
    mouseup(input)
    expect(mouseup(input).defaultPrevented).toBe(false)
  })

  it('forgets the focus once the field is left', () => {
    const input = mount()
    void interact(() => requiredTestValue(input).focus())
    void interact(() => requiredTestValue(input).blur())
    expect(mouseup(input).defaultPrevented).toBe(false)
  })
})

describe('Stepper display word', () => {
  it('shows a word instead of the number at a special value, and the + still steps from it', () => {
    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = mountRoot(host)
    const seen: number[] = []
    interact(() => root.render(<Stepper value={0} step={5} unit="%" display="Bar" onChange={(v) => seen.push(v)} />))
    expect($(host, '.stp-word').textContent).toBe('Bar')
    expect(host.querySelector('input')).toBeNull()
    expect(host.textContent).not.toContain('%')
    interact(() => {
      host.querySelectorAll('button')[1].click()
    })
    expect(seen.at(-1)).toBe(5)
    interact(() => root.unmount())
    host.remove()
  })
})

// Screen-reader names (1.4.5 QA): about fifty settings switches said only "switch, on", and the
// number field of a labelled stepper had no name at all.
describe('names for a screen reader', () => {
  it('a switch in a row takes the row title as its name', () => {
    void interact(() =>
      root.render(
        <Row title="Keep screen awake" subtitle="Stays on while you train.">
          <Switch checked onChange={() => {}} />
        </Row>,
      ),
    )
    expect($(host, '[role="switch"]').getAttribute('aria-label')).toBe('Keep screen awake')
  })
  it('follows the title when the row is re-rendered in another language', () => {
    void interact(() =>
      root.render(
        <Row title="Keep screen awake">
          <Switch checked onChange={() => {}} />
        </Row>,
      ),
    )
    void interact(() =>
      root.render(
        <Row title="Bildschirm anlassen">
          <Switch checked onChange={() => {}} />
        </Row>,
      ),
    )
    expect($(host, '[role="switch"]').getAttribute('aria-label')).toBe('Bildschirm anlassen')
  })
  it('keeps the name its caller gave it', () => {
    void interact(() =>
      root.render(
        <Row title="Sound">
          <Switch aria-label="Rest timer sound" checked onChange={() => {}} />
        </Row>,
      ),
    )
    expect($(host, '[role="switch"]').getAttribute('aria-label')).toBe('Rest timer sound')
  })
  it('a stepper names its number field after its label', () => {
    void interact(() => root.render(<Stepper label="Reps" value={5} onChange={() => {}} />))
    expect($<HTMLInputElement>(host, 'input.num').getAttribute('aria-label')).toBe('Reps')
    void interact(() => root.render(<Stepper ariaLabel="Weight" value={5} onChange={() => {}} />))
    expect($<HTMLInputElement>(host, 'input.num').getAttribute('aria-label')).toBe('Weight')
  })
})
