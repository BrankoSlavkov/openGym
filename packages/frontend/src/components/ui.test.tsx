/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// The Solid controls (ui.solid.ts) against the same cases as the React ones (ui.test.tsx).
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { NumberField, numWidthCh, Row, Slider, SLIDER_GRAB_PX, Switch } from './ui.solid.ts'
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

function pointer(target: EventTarget, type: string, { x = 0, button = 0 } = {}) {
  const event = new Event(type, { bubbles: true, cancelable: true })
  for (const [k, v] of Object.entries({ pointerId: 1, pointerType: 'touch', button, clientX: x, clientY: 0 }))
    Object.defineProperty(event, k, { configurable: true, value: v })
  interact(() => target.dispatchEvent(event))
}
const type = (el: HTMLInputElement, value: string) =>
  interact(() => {
    el.value = value
    el.dispatchEvent(new InputEvent('input', { bubbles: true }))
  })

// 300px track from x=100 to x=400 over 0..300, so 1px is 1 unit.
const mountSlider = (value: number, onChange: (v: number) => void) => {
  interact(() => root.render(() => <Slider value={value} min={0} max={300} step={1} onChange={onChange} />))
  const el = host.querySelector<HTMLElement>('.sld')!
  vi.spyOn(el, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 300, 20))
  return el
}

describe('Slider (Solid)', () => {
  it('drags relative to the grab point when the touch lands on the knob', () => {
    const onChange = vi.fn()
    const el = mountSlider(80, onChange) // knob at x=180
    pointer(el, 'pointerdown', { x: 180 + SLIDER_GRAB_PX - 2 })
    expect(onChange).not.toHaveBeenCalled()
    expect(el.classList.contains('dragging')).toBe(true)
    pointer(window, 'pointermove', { x: 180 + SLIDER_GRAB_PX - 2 + 60 })
    expect(onChange).toHaveBeenLastCalledWith(140)
    pointer(window, 'pointerup')
    expect(el.classList.contains('dragging')).toBe(false)
    pointer(window, 'pointermove', { x: 300 })
    expect(onChange).toHaveBeenCalledTimes(1) // no listener left after release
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

  it('mirrors the pointer and the arrows under dir=rtl', () => {
    document.documentElement.dir = 'rtl'
    try {
      const onChange = vi.fn()
      const el = mountSlider(50, onChange)
      pointer(el, 'pointerdown', { x: 110 })
      expect(onChange).toHaveBeenLastCalledWith(290)
      pointer(window, 'pointerup')
      const key = (k: string) =>
        interact(() => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })))
      key('ArrowLeft')
      expect(onChange).toHaveBeenLastCalledWith(51)
      key('ArrowRight')
      expect(onChange).toHaveBeenLastCalledWith(49)
      key('ArrowUp')
      expect(onChange).toHaveBeenLastCalledWith(51)
    } finally {
      document.documentElement.dir = 'ltr'
    }
  })

  it('draws the fill and the knob at the value', () => {
    mountSlider(150, () => {})
    expect(host.querySelector<HTMLElement>('.sld-fill')!.style.width).toBe('50%')
    expect(host.querySelector('.sld')!.getAttribute('aria-valuenow')).toBe('150')
  })
})

describe('NumberField (Solid)', () => {
  // Digits are one ch each under tabular numerals; a decimal point is narrower.
  it('measures digits as one ch and a decimal point as half', () => {
    expect(numWidthCh('82')).toBe(2)
    expect(numWidthCh('82.5')).toBe(3.5)
    expect(numWidthCh('')).toBe(1)
  })

  it('tracks the draft on screen while typing, sized to it with fit', () => {
    const [fit, setFit] = createSignal(true)
    interact(() =>
      root.render(() => {
        const [v, setV] = createSignal(70)
        return <NumberField fit={fit()} value={v()} onChange={setV} />
      }),
    )
    const input = host.querySelector('input')!
    expect(input.value).toBe('70')
    expect(input.style.width).toBe('2ch')
    type(input, '')
    expect(input.value).toBe('')
    expect(input.style.width).toBe('1ch')
    type(input, '82,5')
    expect(input.value).toBe('82.5')
    expect(input.style.width).toBe('3.5ch')
    interact(() => setFit(false))
    expect(input.style.width).toBe('')
  })

  it('takes 8.5 typed key by key as 8, not 85, and shows the whole number after blur', () => {
    const changes: number[] = []
    interact(() =>
      root.render(() => {
        const [v, setV] = createSignal(10)
        return (
          <NumberField
            decimal={false}
            value={v()}
            onChange={(n) => {
              changes.push(n)
              setV(n)
            }}
          />
        )
      }),
    )
    const input = host.querySelector('input')!
    expect(input.getAttribute('inputmode')).toBe('numeric')
    type(input, '8')
    type(input, input.value + '.')
    type(input, input.value + '5')
    expect(changes).toEqual([8, 8, 8])
    expect(input.value).toBe('8.5')
    interact(() => input.dispatchEvent(new FocusEvent('blur')))
    expect(input.value).toBe('8')
  })

  it('shows a new value from its owner while focused, and a nullable field hands on null', () => {
    const [v, setV] = createSignal<number | null>(5)
    const seen: (number | null)[] = []
    interact(() =>
      root.render(() => (
        <NumberField
          nullable
          value={v()}
          onChange={(n) => {
            seen.push(n)
            setV(n)
          }}
        />
      )),
    )
    const input = host.querySelector('input')!
    type(input, '7')
    interact(() => setV(9))
    expect(input.value).toBe('9')
    type(input, '')
    expect(seen.at(-1)).toBeNull()
  })

  it('keeps the selection through the release of the tap that focused it, only that one', () => {
    interact(() => root.render(() => <NumberField value={62.5} onChange={() => {}} />))
    const input = host.querySelector('input')!
    const mouseup = () => {
      const e = new MouseEvent('mouseup', { bubbles: true, cancelable: true })
      interact(() => input.dispatchEvent(e))
      return e.defaultPrevented
    }
    interact(() => input.focus())
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4])
    expect(mouseup()).toBe(true)
    expect(mouseup()).toBe(false)
  })
})

describe('names for a screen reader (Solid)', () => {
  it('a switch in a row takes the row title as its name, and follows it', () => {
    const [title, setTitle] = createSignal('Keep screen awake')
    interact(() =>
      root.render(() => (
        <Row title={title()} subtitle="Stays on while you train.">
          <Switch checked onChange={() => {}} />
        </Row>
      )),
    )
    const sw = host.querySelector('[role="switch"]')!
    expect(sw.getAttribute('aria-label')).toBe('Keep screen awake')
    expect(sw.getAttribute('aria-checked')).toBe('true')
    interact(() => setTitle('Bildschirm anlassen'))
    return Promise.resolve().then(() => expect(sw.getAttribute('aria-label')).toBe('Bildschirm anlassen'))
  })

  it('keeps the name its caller gave it, and toggles', () => {
    const onChange = vi.fn()
    interact(() =>
      root.render(() => (
        <Row title="Sound">
          <Switch aria-label="Rest timer sound" onChange={onChange} />
        </Row>
      )),
    )
    const sw = host.querySelector<HTMLButtonElement>('[role="switch"]')!
    expect(sw.getAttribute('aria-label')).toBe('Rest timer sound')
    expect(sw.className).toBe('sw')
    interact(() => sw.click())
    expect(onChange).toHaveBeenCalledWith(true)
  })
})
