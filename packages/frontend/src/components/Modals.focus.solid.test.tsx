/** @jsxImportSource @solidjs/web */
// @vitest-environment happy-dom
// A sheet is a dialog (1.4.5 QA): named, modal, focused on open, and the focus goes back to the
// button that opened it. Before, the focus stayed on the page behind and ended on <body>.
import { createElement, Fragment } from 'react'
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test'
import Modals from './Modals.solid.tsx'
import { interactAsync } from '../test-mount.ts'
import { requiredTestValue } from '../test-required.ts'
import type { SheetEntry } from '../store/useUI.ts'
import { mountHost, setSheets, sheet, sheets, unmountHost, type Mounted } from './modals/modals.test-util.ts'

let m: Mounted | null = null

beforeEach(async () => {
  m = await mountHost((root) => root.render(() => <Modals />))
})
afterEach(async () => {
  await unmountHost(m)
  m = null
})

const dialogs = () => [...document.querySelectorAll<HTMLElement>('#modal-root [role="dialog"]')]
const byId = (id: string) => requiredTestValue(document.getElementById(id))

const weighIn = (): SheetEntry =>
  sheet('1', {
    view: () => (
      <>
        <h3>Log body weight</h3>
        <input id="w" />
        <button id="save">Save</button>
      </>
    ),
  })

describe('a sheet as a dialog', () => {
  it('is a modal dialog named after its heading, for a bottom sheet and a centred one', async () => {
    await setSheets([weighIn()])
    const [d] = dialogs()
    expect(d.className).toBe('sheet')
    expect(d.getAttribute('aria-modal')).toBe('true')
    expect(d.getAttribute('aria-label')).toBe('Log body weight')
    await setSheets([
      sheet('2', {
        kind: 'center',
        view: () => (
          <>
            <h3>Workout complete!</h3>
            <button>Nice!</button>
          </>
        ),
      }),
    ])
    expect(dialogs()[0].className).toContain('center')
    expect(dialogs()[0].getAttribute('aria-label')).toBe('Workout complete!')
  })

  it('is named after the heading of React content too, once the island has drawn it', async () => {
    await setSheets([
      sheet('react', {
        render: () =>
          createElement(
            Fragment,
            null,
            createElement('h3', null, 'Plate calculator'),
            createElement('button', null, 'OK'),
          ),
      }),
    ])
    await interactAsync(() => new Promise((r) => setTimeout(r, 0))) // the MutationObserver's turn
    const [d] = dialogs()
    expect(d.querySelector('h3')?.textContent).toBe('Plate calculator')
    expect(d.getAttribute('aria-label')).toBe('Plate calculator')
  })

  it('takes the focus when it opens, on the sheet itself and not on its first field', async () => {
    byId('opener').focus()
    await setSheets([weighIn()])
    expect(document.activeElement).toBe(dialogs()[0])
  })

  it('hands the focus back to the button that opened it', async () => {
    byId('opener').focus()
    await setSheets([weighIn()])
    await setSheets([])
    expect(document.activeElement).toBe(byId('opener'))
  })

  it('does not put the focus back into a text field (the keyboard would come up again)', async () => {
    byId('field').focus()
    await setSheets([weighIn()])
    await setSheets([])
    expect(document.activeElement).not.toBe(document.getElementById('field'))
  })

  it("a second sheet opened from the first gives the focus back to the first one's button", async () => {
    byId('opener').focus()
    const first = weighIn()
    await setSheets([first])
    byId('save').focus()
    const second = sheet('3', {
      view: () => (
        <>
          <h3>Sure?</h3>
          <button id="yes">Yes</button>
        </>
      ),
    })
    await setSheets([first, second])
    expect(document.activeElement).toBe(dialogs()[1])
    await setSheets([first])
    expect(document.activeElement).toBe(byId('save'))
  })

  it('keeps Tab inside the sheet on top', async () => {
    byId('opener').focus()
    await setSheets([weighIn()])
    // happy-dom has no layout, so nothing counts as on screen: the sheet keeps the focus itself.
    byId('opener').focus()
    const ev = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    await interactAsync(async () => {
      window.dispatchEvent(ev)
    })
    expect(ev.defaultPrevented).toBe(true)
    expect(dialogs()[0].contains(document.activeElement)).toBe(true)
  })

  it('closes the top sheet on Escape, unless it is locked', async () => {
    await setSheets([weighIn(), sheet('locked', { locked: true })])
    await interactAsync(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(sheets()).toHaveLength(2)
    await setSheets([weighIn(), sheet('top')])
    await interactAsync(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(sheets().map((s) => s.id)).toEqual(['1'])
  })
})
