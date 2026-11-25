import { requiredTestValue } from '../test-required.ts'
// @vitest-environment happy-dom
// QA round 2 (2026-10-06): on a busy phone the last moves of a fast swipe can be dropped, so the
// row stopped where the last move left it (84 of 310 px) and only opened. The release now counts
// where the finger lifted.
import React from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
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
beforeEach(() => {
  Object.defineProperty(window, 'innerWidth', { value: 400, configurable: true })
  widthDesc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    get(this: void) {
      return 360
    },
    configurable: true,
  })
})
afterEach(() => {
  if (widthDesc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', widthDesc)
  else Reflect.deleteProperty(HTMLElement.prototype, 'clientWidth')
})

async function swipe(moves: number[], upX: number) {
  const onDelete = vi.fn()
  const host = document.createElement('div')
  document.body.appendChild(host)
  const root = mountRoot(host)
  await interactAsync(async () => {
    root.render(
      <SwipeRow onDelete={onDelete}>
        <span>row</span>
      </SwipeRow>,
    )
  })
  const row = host.querySelector<HTMLElement>('.swrow')
  await interactAsync(async () => {
    requiredTestValue(row).dispatchEvent(pe('pointerdown', 340, 0))
  })
  let t = 0
  for (const x of moves)
    await interactAsync(async () => {
      requiredTestValue(row).dispatchEvent(pe('pointermove', x, (t += 20)))
    })
  await interactAsync(async () => {
    requiredTestValue(row).dispatchEvent(pe('pointerup', upX, 300))
  })
  await interactAsync(async () => {
    await new Promise((r) => setTimeout(r, 900))
  })
  const out = { deleted: onDelete.mock.calls.length, transform: $(host, '.swfront').style.transform }
  interact(() => root.unmount())
  host.remove()
  return out
}

it('a swipe whose last moves were dropped still deletes: the finger lifted far past the line', async () => {
  const r = await swipe([316, 291, 274, 256], 30)
  expect(r.deleted).toBe(1)
})

it('every move delivered deletes as before', async () => {
  const r = await swipe([316, 291, 274, 256, 180, 100, 30], 30)
  expect(r.deleted).toBe(1)
})

it('a short swipe lifted where the last move was still only opens the row', async () => {
  const r = await swipe([316, 291, 274, 256], 256)
  expect(r.deleted).toBe(0)
})
