// @vitest-environment happy-dom
// The Solid SwipeRow (migration-plan.md D8) behaves as the React one (SwipeRow.layout.test.tsx,
// SwipeRow.pointerup.test.tsx): the width is read once per swipe (#431), the release counts where the
// finger lifted (QA round 2), a delete-only row has no copy pane, a shut pane is out of reach, and a
// copy row names both buttons.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createSignal } from 'solid-js'
import SwipeRow from './SwipeRow.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot, type TestRoot } from '../test-mount.ts'

const pe = (type: string, x: number, t: number) => {
  const e = new Event(type, { bubbles: true, cancelable: true })
  Object.defineProperties(e, {
    pointerId: { value: 1 },
    pointerType: { value: 'touch' },
    clientX: { value: x },
    clientY: { value: 100 },
    timeStamp: { value: t },
  })
  return e
}
let widthDesc: PropertyDescriptor | undefined
let reads = 0
let host: HTMLDivElement
let root: TestRoot
beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
  widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    get(this: void) {
      reads++
      return 360
    },
    configurable: true,
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = mountRoot(host)
})
afterEach(() => {
  interact(() => root.unmount())
  host.remove()
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc)
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
})
const send = (type: string, x: number, t: number) =>
  interactAsync(async () => {
    $(host, '.swrow').dispatchEvent(pe(type, x, t))
  })

async function swipe(moves: number[], upX: number) {
  const onDelete = vi.fn()
  interact(() =>
    root.render(() => (
      <SwipeRow onDelete={onDelete}>
        <span>row</span>
      </SwipeRow>
    )),
  )
  await send('pointerdown', 340, 0)
  let t = 0
  for (const x of moves) await send('pointermove', x, (t += 20))
  await send('pointerup', upX, 300)
  await interactAsync(() => new Promise((r) => setTimeout(r, 900)))
  return onDelete.mock.calls.length
}

describe('SwipeRow (Solid)', () => {
  it('resets a shut row on a timer change without measuring its width', () => {
    const [closeKey, setCloseKey] = createSignal(0)
    interact(() => root.render(() => <SwipeRow closeKey={closeKey()} />))
    reads = 0
    interact(() => setCloseKey(1))
    expect(reads).toBe(0)
    expect($(host, '.swfront').style.transform).toBe('')
  })

  it('reads the row width once per swipe, not once per move', async () => {
    interact(() =>
      root.render(() => (
        <SwipeRow onDelete={() => {}}>
          <span>row</span>
        </SwipeRow>
      )),
    )
    await send('pointerdown', 300, 0)
    await send('pointermove', 290, 16) // locks
    reads = 0
    for (let k = 1; k <= 10; k++) await send('pointermove', 290 - k * 5, 16 + k * 16)
    expect(reads).toBe(0)
    expect($(host, '.swfront').style.transform).toBe('translateX(-60px)')
  })

  it('a swipe whose last moves were dropped still deletes: the finger lifted far past the line', async () => {
    expect(await swipe([316, 291, 274, 256], 30)).toBe(1)
  })

  it('every move delivered deletes as before', async () => {
    expect(await swipe([316, 291, 274, 256, 180, 100, 30], 30)).toBe(1)
  })

  it('a short swipe lifted where the last move was still only opens the row', async () => {
    expect(await swipe([316, 291, 274, 256], 256)).toBe(0)
  })

  it('is delete-only without onCopy, its shut pane out of reach, and keeps the outer attributes', () => {
    interact(() =>
      root.render(() => (
        <SwipeRow class="swrow-item" data-x="1" deleteLabel="Remove" deleteName="Remove Squat" deleteIcon="minus">
          <span>row</span>
        </SwipeRow>
      )),
    )
    const row = $(host, '.swrow')
    expect(row.classList.contains('swrow-item')).toBe(true)
    expect(row.getAttribute('data-x')).toBe('1')
    expect(row.hasAttribute('data-swipe-ignore')).toBe(true)
    expect(host.querySelector('.swpane.cp')).toBeNull()
    const pane = $(host, '.swpane.del')
    expect(pane.textContent).toBe('Remove')
    expect(pane.getAttribute('aria-hidden')).toBe('true')
    const button = pane.querySelector('button')!
    expect(button.tabIndex).toBe(-1)
    expect(button.getAttribute('aria-label')).toBe('Remove Squat')
  })

  it('a copy row has both panes, named, and a greyed delete side when it cannot delete', () => {
    interact(() =>
      root.render(() => (
        <SwipeRow canDelete={false} onCopy={() => {}} copyName="Copy set 2" deleteName="Delete set 2">
          <span>row</span>
        </SwipeRow>
      )),
    )
    expect($(host, '.swpane.cp').textContent).toBe('Copy set')
    expect($(host, '.swpane.cp button').getAttribute('aria-label')).toBe('Copy set 2')
    expect($(host, '.swpane.del').classList.contains('dis')).toBe(true)
    expect($(host, '.swpane.del').textContent).toBe('Delete')
  })
})
