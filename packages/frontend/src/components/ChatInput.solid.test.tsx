/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
import { createSignal } from 'solid-js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { requiredTestValue } from '../test-required.ts'
import { composerHeight, MIN_HEIGHT } from './chat-input-core.ts'
import ChatInput from './ChatInput.solid.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, mountRoot, type TestRoot } from '../test-mount.ts'
import { typeInto } from './sheets/top-sheet.test-util.ts'

/* The Coach's message box grows with the text up to 40% of the room above the keyboard, and opens
   into a tall editor and back. happy-dom lays nothing out, so scrollHeight is stubbed. */
describe('composerHeight', () => {
  it('as tall as the text, from one line up to 40% of the room', () => {
    expect(composerHeight({ scrollHeight: 20, visible: 800 })).toBe(MIN_HEIGHT)
    expect(composerHeight({ scrollHeight: 150, visible: 800 })).toBe(150)
    expect(composerHeight({ scrollHeight: 900, visible: 800 })).toBe(320)
  })
  it('follows the room the keyboard leaves', () => {
    expect(composerHeight({ scrollHeight: 900, visible: 400 })).toBe(160)
  })
  it('the tall editor takes 70% of the room, however short the text', () => {
    expect(composerHeight({ scrollHeight: 10, visible: 800, expanded: true })).toBe(560)
  })
  it('never below one line, whatever it is told', () => {
    expect(composerHeight({})).toBe(MIN_HEIGHT)
    expect(composerHeight({ scrollHeight: 300, visible: 50 })).toBe(MIN_HEIGHT)
  })
})

describe('ChatInput', () => {
  let host: HTMLElementTagNameMap['div'], root: TestRoot, scroll: number
  beforeEach(() => {
    scroll = 30
    vi.spyOn(HTMLTextAreaElement.prototype, 'scrollHeight', 'get').mockImplementation(() => scroll)
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 })
    host = document.createElement('div')
    host.className = 'chat'
    document.body.appendChild(host)
    root = mountRoot(host)
  })
  afterEach(() => {
    interact(() => root.unmount())
    host.remove()
    vi.restoreAllMocks()
  })

  function Harness(props: { onSend: () => void }) {
    const [v, setV] = createSignal('')
    const [x, setX] = createSignal(false)
    return <ChatInput value={v()} onChange={setV} onSend={props.onSend} expanded={x()} setExpanded={setX} />
  }
  const type = (el: Element, value: string) => interact(() => typeInto(el, value))
  const key = (el: { dispatchEvent: (arg0: KeyboardEvent) => void }, k: string, shift = false) =>
    interact(() => {
      el.dispatchEvent(new KeyboardEvent('keydown', { key: k, shiftKey: shift, bubbles: true, cancelable: true }))
    })

  it('grows with a long message, offers the tall editor, and Enter sends only from the small box', () => {
    const onSend = vi.fn()
    interact(() => root.render(() => <Harness onSend={onSend} />))
    const ta = host.querySelector('textarea')
    expect(requiredTestValue(ta).style.height).toBe('44px')
    expect(host.querySelector<HTMLElement>('.composer-grow')).toBeNull()
    scroll = 200
    type(requiredTestValue(ta), 'a long message\n'.repeat(8))
    expect(requiredTestValue(ta).style.height).toBe('200px')
    expect(host.style.getPropertyValue('--composer-extra')).toBe('156px')
    const grow = host.querySelector<HTMLElement>('.composer-grow')
    expect(requiredTestValue(grow).getAttribute('aria-label')).toBe('Make the box bigger')
    interact(() => requiredTestValue(grow).click())
    expect(requiredTestValue(ta).style.height).toBe('560px')
    key(requiredTestValue(ta), 'Enter')
    expect(onSend).not.toHaveBeenCalled()
    interact(() => $(host, '.composer-grow').click())
    expect(requiredTestValue(ta).style.height).toBe('200px')
    key(requiredTestValue(ta), 'Enter', true)
    expect(onSend).not.toHaveBeenCalled()
    key(requiredTestValue(ta), 'Enter')
    expect(onSend).toHaveBeenCalledTimes(1)
  })

  it('is measured again when the keyboard changes the room, until it goes', () => {
    const vv = Object.assign(new EventTarget(), { height: 800, offsetTop: 0 })
    vi.stubGlobal('visualViewport', vv)
    try {
      scroll = 900
      interact(() => root.render(() => <Harness onSend={() => {}} />))
      const ta = requiredTestValue(host.querySelector('textarea'))
      expect(ta.style.height).toBe('320px')
      vv.height = 400
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 400 })
      interact(() => vv.dispatchEvent(new Event('resize')))
      expect(ta.style.height).toBe('160px')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
