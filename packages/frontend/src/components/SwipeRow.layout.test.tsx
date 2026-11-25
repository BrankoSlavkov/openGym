import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// #431: the row's width was read on every move, right after the move before had written the
// panes' widths, which forces a layout per frame on a phone. It is read once as the swipe locks.
import React from 'react'
import { afterEach, beforeEach, expect, it } from 'vite-plus/test'
import SwipeRow from './SwipeRow.tsx'
import { $ } from '../test-dom.test-util.ts'
import { interact, interactAsync, mountRoot } from '../test-mount.ts'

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
let widthDesc: PropertyDescriptor|undefined
let reads = 0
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
})
afterEach(() => {
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc)
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
})

it('reads the row width once per swipe, not once per move', async () => {
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  await interactAsync(async () => {
    root.render(
      <SwipeRow onDelete={() => {}}>
        <span>row</span>
      </SwipeRow>,
    )
  })
  const row = host.querySelector<HTMLElement>('.swrow')
  await interactAsync(async () => {
    requiredTestValue(row).dispatchEvent(pe('pointerdown', 300, 0))
  })
  await interactAsync(async () => {
    requiredTestValue(row).dispatchEvent(pe('pointermove', 290, 16))
  }) // locks
  reads = 0
  for (let k = 1; k <= 10; k++)
    await interactAsync(async () => {
      requiredTestValue(row).dispatchEvent(pe('pointermove', 290 - k * 5, 16 + k * 16))
    })
  expect(reads).toBe(0)
  expect($(host, '.swfront').style.transform).toBe('translateX(-60px)')
  interact(() => root.unmount())
  host.remove()
})
